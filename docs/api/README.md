# Qaryati REST API Documentation

- **Spec:** [`openapi.yaml`](./openapi.yaml) (OpenAPI 3.0.3, 32 operations, validated)
- **Design review:** [`design-review.md`](./design-review.md)
- **Base URL:** `http://localhost:8000` · **API prefix:** `/api/v1`

## Importing into Apidog

1. Apidog → *Project* → **Settings → Import Data → OpenAPI/Swagger**.
2. Choose `docs/api/openapi.yaml` (or paste its raw GitHub URL for auto-sync).
3. Import mode: *Smart merge*. Endpoints are grouped by the tags: Auth, Villages, Population, Geography, History, Landmarks, Culture, Agriculture, Facilities, Geocoding, System.
4. In **Environments**, create `local` with base URL `http://localhost:8000`.
5. Run `POST /auth/login`, copy `data.token`, and put it in the **Auth → Bearer Token** of the project (or an environment variable `{{token}}`). Protected endpoints are marked with the lock icon.

## Endpoint summary

`🔓` = public · `🔒 roles` = JWT required with one of the roles.

| Method | Path | Access | Success | Notes |
|---|---|---|---|---|
| POST | `/auth/register` | 🔓 | 201 | Always creates a `VIEWER` |
| POST | `/auth/login` | 🔓 (5/15 min) | 200 | Returns JWT |
| GET | `/villages` | 🔓 | 200 | Paginated, filter, search, sort |
| POST | `/villages` | 🔒 ADMIN, EDITOR | 201 | Starts as `DRAFT` |
| GET | `/villages/{id}` | 🔓 | 200 | `id` or `slug` |
| PATCH | `/villages/{id}` | 🔒 ADMIN, EDITOR | 200 | Partial update |
| PATCH | `/villages/{id}/archive` | 🔒 ADMIN, EDITOR | 200 | Idempotent |
| PATCH | `/villages/{id}/verify` | 🔒 ADMIN, VERIFIER | 200 | 409 if archived |
| GET/POST | `/villages/{villageId}/population` | GET 🔓 / POST 🔒 ADMIN, EDITOR | 200 / 201 | 409 duplicate `(year, source)` |
| PATCH | `/villages/{villageId}/population/{recordId}` | 🔒 ADMIN, EDITOR | 200 | |
| GET | `/villages/{villageId}/population/statistics` | 🔓 | 200 | Raw-SQL aggregation per year |
| GET/POST | `/villages/{villageId}/geography` | GET 🔓 / POST 🔒 ADMIN, EDITOR | 200 / 201 | One record per village |
| PATCH | `/villages/{villageId}/geography` | 🔒 ADMIN, EDITOR | 200 | Singleton, no child id |
| GET/POST | `/villages/{villageId}/history` | same pattern | 200 / 201 | |
| PATCH | `/villages/{villageId}/history/{eventId}` | 🔒 ADMIN, EDITOR | 200 | |
| GET/POST | `/villages/{villageId}/landmarks` | same pattern | 200 / 201 | |
| PATCH | `/villages/{villageId}/landmarks/{landmarkId}` | 🔒 ADMIN, EDITOR | 200 | |
| GET/POST | `/villages/{villageId}/culture` | same pattern | 200 / 201 | |
| PATCH | `/villages/{villageId}/culture/{cultureId}` | 🔒 ADMIN, EDITOR | 200 | |
| GET/POST | `/villages/{villageId}/agriculture` | same pattern | 200 / 201 | |
| PATCH | `/villages/{villageId}/agriculture/{productId}` | 🔒 ADMIN, EDITOR | 200 | |
| GET/POST | `/villages/{villageId}/facilities` | same pattern | 200 / 201 | |
| PATCH | `/villages/{villageId}/facilities/{facilityId}` | 🔒 ADMIN, EDITOR | 200 | |
| GET | `/villages/{villageId}/geocoding` | 🔒 ADMIN, EDITOR | 200 | Nominatim suggestion |
| GET | `/health` | 🔓 (outside `/api/v1`) | 200 | |

There are no `DELETE` endpoints; villages are archived instead of removed.

## Authentication (JWT)

1. **Register** `POST /api/v1/auth/register` → user with role `VIEWER`.
2. **Login** `POST /api/v1/auth/login` → 
   ```json
   { "success": true, "message": "Login successful",
     "data": { "token": "<JWT>", "user": { "id": "...", "name": "...", "email": "...", "role": "EDITOR" } } }
   ```
3. **Call protected endpoints** with the header `Authorization: Bearer <JWT>`.

| Property | Value |
|---|---|
| Algorithm | HS256 only (other algorithms are rejected) |
| Secret | `JWT_SECRET` env var (server fails with 500 if missing) |
| Payload | `{ userId, role, iat, exp }` |
| Lifetime | 1 hour, no refresh endpoint (log in again) |
| Passwords | bcrypt (cost 12), 8–72 chars |
| Role checks | The user and **role are re-read from the database on every request**; the `role` inside the token is not trusted, so role changes apply immediately |

Request pipeline for a protected route:
`rate limit → authenticate (401) → authorize (403) → validate (400) → service (404 / 409) → 2xx`

Roles: `ADMIN` (everything), `EDITOR` (create/update/archive/geocoding), `VERIFIER` (verify), `VIEWER` (read-only; all reads are public anyway).

## Response format

Success:
```json
{ "success": true, "message": "Landmark created successfully", "data": { } }
```
`message` appears on most writes (not on village create/update, see the design review). The village list adds `pagination: { page, limit, total, totalPages }`.

Error:
```json
{ "success": false, "message": "Village not found" }
```
5xx errors always return the generic `"Internal Server Error"`. Every response carries an `X-Request-ID` header; quote it when reporting a problem.

## HTTP status codes

| Code | Meaning in Qaryati | Typical message |
|---|---|---|
| 200 | Read or update succeeded | |
| 201 | Resource created | |
| 400 | Zod validation failed, malformed JSON, or invalid village name for geocoding | `Validation failed` |
| 401 | No/malformed `Authorization`, invalid/expired token, user no longer exists, wrong login | `Authentication required`, `Invalid or expired token`, `User not found`, `Invalid email or password` |
| 403 | Role not allowed, or CORS origin not allowed | `Access denied`, `Origin not allowed by CORS` |
| 404 | Village or child record not found, or unknown route | `Village not found`, `Village or landmark not found`, `Route not found` |
| 409 | Email taken; duplicate population `(year, source)`; geography already exists; **write to an archived village**; verifying an archived village | `Cannot modify an archived village` |
| 429 | Rate limit exceeded (API, login, or internal geocoding limiter) | `Too many requests. Please try again later.` |
| 500 | Unexpected error | `Internal Server Error` |
| 502 | Geocoding provider returned invalid data | `Invalid geocoding response` |
| 503 | Geocoding provider down or not configured | `External geocoding provider unavailable` |
| 504 | Geocoding provider timeout (4 s) | `Geocoding request timed out` |

## Validation errors

Request bodies are validated with Zod before reaching the business logic. A failure returns **400** with one entry per problem; `field` is `body.<name>`, `query.<name>` or `params.<name>`:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "body.currentNameAr", "message": "Too small: expected string to have >=2 characters" },
    { "field": "body.governorate",   "message": "Invalid option: expected one of \"JENIN\"|\"TUBAS\"|..." }
  ]
}
```

Rules worth knowing:

- **Strict bodies:** unknown fields are rejected (400) on auth and all sub-resources. `POST /villages` is the exception: unknown fields are silently dropped. `PATCH /villages/{id}` is strict.
- **Updates need data:** every PATCH body must contain at least one field (`At least one field is required`).
- **Enums:** `governorate`, `status` filter, `sortBy`, `sortOrder`, `type` (landmark/facility/alt-name) must match the listed values exactly (upper-case).
- **Ranges:** latitude −90..90, longitude −180..180, elevation (geography) −400..3000, `year` 1..current year, `population` ≥ 0, `landArea` > 0, `locationDescription*` ≥ 10 chars, dates are `YYYY-MM-DD`.
- **Pagination query** (`page`, `limit`) is *not* rejected when invalid; it is coerced to defaults (page 1, limit 10, max 100).
- Validation runs **before** the village lookup, so a bad body on an unknown village gives 400, not 404.

## Business rules that surface as errors

| Rule | Result |
|---|---|
| Sub-resources of an `ARCHIVED` village are read-only | 409 on POST/PATCH |
| One population record per `(village, year, source)` | 409 |
| One geography record per village | 409 on second POST |
| Archived villages can't be verified | 409 |
| Village `slug` is generated, never client-supplied | n/a |
| Every write is stored in `AuditLog` in the same DB transaction | n/a |

## Rate limits

| Scope | Limit |
|---|---|
| `/api/v1/*` | 100 requests / 15 min per client |
| `POST /api/v1/auth/login` | 5 requests / 15 min (also counts toward the general limit) |
| Geocoding upstream | 1 external call / ~1.1 s per server process, cached 24 h, 4 s timeout, no retry |

`RateLimit` / `RateLimit-Policy` response headers (IETF draft-7) tell clients the remaining quota.