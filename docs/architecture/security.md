# Security

Decision record: [ADR-0003](../adr/0003-jwt-authentication-and-rbac.md). This document describes what is implemented, the threats it addresses, and what is still open.

## 1. Authentication

- JWT signed with HS256 using `JWT_SECRET`. On verification the algorithm is pinned to HS256.
- Tokens expire after one hour.
- The token must carry a string `userId`. The middleware then loads the user (`id`, `name`, `email`, `role`) from PostgreSQL, so deleted users and role changes apply immediately.
- Missing, malformed or invalid tokens return HTTP 401.
- Passwords are hashed with bcrypt (12 rounds) and compared with `bcrypt.compare`. Password hashes are never returned: queries use Prisma `select` with the permitted fields only.

## 2. Authorization

`authorize(...roles)` runs after `authenticate` and returns 403 when the role is not allowed.

| Action | Endpoints | Allowed |
|---|---|---|
| Register, log in | `POST /auth/register`, `POST /auth/login` | anyone |
| Read data | every GET (villages, population, statistics, geography, history, landmarks, culture, agriculture, facilities) | anyone, no token needed |
| Create or update a village | `POST /villages`, `PATCH /villages/:id` | ADMIN, EDITOR |
| Archive a village | `PATCH /villages/:id/archive` | ADMIN, EDITOR |
| Verify a village | `PATCH /villages/:id/verify` | ADMIN, VERIFIER |
| Create or update population, geography, history, landmark, culture, agriculture and facility records | POST and PATCH under `/villages/:villageId/...` | ADMIN, EDITOR |
| Geocoding suggestion | `GET /villages/:villageId/geocoding` | ADMIN, EDITOR |
| Delete anything | no DELETE endpoint exists | nobody |

Paths are relative to `/api/v1`. VIEWER has no write permission, so a VIEWER token gives the same access as no token. Villages are archived, not deleted, and archived villages cannot be modified.

## 3. Transport and browser protections

- `helmet` sets standard security headers.
- CORS allow-list from `CORS_ORIGINS`. A browser request from an unlisted origin is rejected with 403. Requests without an `Origin` header (curl, server to server) are allowed, and protected resources still need a valid token. If `CORS_ORIGINS` is empty, every browser origin is rejected.
- TLS is not terminated by the application or by the Compose files. HTTPS must be provided by a reverse proxy or the hosting platform.

## 4. Abuse protection

| Control | Setting |
|---|---|
| General API limit | 100 requests per IP per 15 minutes (`/api/v1`) |
| Login limit | 5 requests per IP per 15 minutes |
| Exceeded limit | HTTP 429 with rate-limit headers (`draft-7`) |
| Request body | `express.json()` with Express' default size limit (100 KB) |
| Geocoding | One outgoing provider request per 1.1 s, 4 s timeout, 24 h cache |

## 5. Input handling

- Zod (`validate(schema)` middleware) runs on registration, login, the village list query and every create and update route. Invalid input returns 400. Routes without a schema (GET by id, archive, verify, sub-resource lists, statistics) pass path parameters and queries to the controller unvalidated.
- All database access goes through Prisma. The raw SQL used for population statistics is parameterized (`$queryRaw` with bound values).
- Error responses for status 500 and above are generic. Logs contain the request ID and error type, and never passwords, tokens, authorization headers, request bodies or query values.

## 6. Secrets and configuration

| Variable | Purpose | Rule |
|---|---|---|
| `JWT_SECRET` | Token signing key | Long random value, unique per environment |
| `POSTGRES_PASSWORD` | Database password | Not the placeholder from `.env.example` |
| `DATABASE_URL` | Prisma connection string | Contains the password, keep private |
| `GEOCODING_USER_AGENT` | Identifies the app to Nominatim | Contact address, not a secret |
| `CORS_ORIGINS` | Allowed browser origins | Exact origins only |

`.env` is excluded by `.gitignore` and `.dockerignore`. `.env.example` holds placeholders only. Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 7. Threat summary

| Threat | Mitigation | Residual risk |
|---|---|---|
| Password guessing | Login limiter, bcrypt cost 12 | Limit is per IP and in memory |
| Forged or tampered token | Signature check with pinned algorithm | Secret strength is the operator's responsibility, no rotation |
| Stolen token | One-hour expiry, user re-checked in DB | No refresh or revocation list |
| Privilege escalation | Role read from DB, `authorize` per route | Each new route must declare its roles (covered by route tests) |
| SQL injection | Prisma and parameterized raw SQL, Zod validation | Any future raw SQL must stay parameterized |
| Data leakage | Field selection, generic 500, log hygiene | AuditLog snapshots contain old and new data, restrict who can read them |
| Abuse of the external provider | Rate limit, cache, no retries, identifying User-Agent | Per-process limits |
| Vulnerable dependencies | Lock file, `npm ci`, `body-parser` override | Run `npm audit` before each release |

## 8. Known gaps before a real production deployment

1. **No `trust proxy` setting.** Behind a reverse proxy, all clients appear to share the proxy's IP and the rate limiter would count them together. Configure Express `trust proxy` correctly for the proxy in use.
2. **In-memory rate limiter and cache.** Not shared across instances. Use a shared store.
3. **The container runs as root.** The `Dockerfile` has no `USER` instruction.
4. **Database port exposed in development.** `docker-compose.yml` publishes 5432 to the host. The production-like file does not.
5. **Shared `.env`.** Both Compose files read the same file. Use separate secrets per environment.
6. **No HTTPS, token refresh or revocation.**
7. **No migration history.** Schema changes are applied with `prisma db push`.
8. **Audit log access.** No endpoint or policy is documented for who may read it.
9. **Public registration.** `POST /api/v1/auth/register` needs no token and is covered only by the general limiter (the 5-per-15-minutes limit applies to login only). Confirm that a client cannot choose its own role: the schema default is VIEWER, so the service must ignore any `role` sent in the request body.
10. **Unvalidated path parameters and list queries** on the routes listed in section 5.
11. **Public reads.** All GET endpoints need no token. Whether DRAFT or ARCHIVED villages are hidden from anonymous callers is decided in the service layer and should be documented.
