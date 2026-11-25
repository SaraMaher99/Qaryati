# External API Design

This document covers two things: the REST API that Qaryati exposes to its clients, and the external API that Qaryati consumes (Nominatim).

## Part A: The Qaryati REST API

### A.1 Conventions

| Item | Rule |
|---|---|
| Base path | `/api/v1` (versioned prefix so the API can evolve without breaking clients) |
| Format | JSON requests and responses |
| Authentication | `Authorization: Bearer <JWT>` on protected endpoints; reading public data needs no token |
| Authorization | Role based: ADMIN, EDITOR, VERIFIER, VIEWER (see [security.md](security.md)) |
| Validation | Zod schemas per module; invalid input returns HTTP 400 with field-level messages |
| Request tracing | Every response carries an `X-Request-ID` header (UUID) that also appears in the server logs |
| CORS | Browser origins must be listed in `CORS_ORIGINS`; other origins are rejected |
| Rate limits | 100 requests per IP per 15 minutes for `/api/v1`; 5 requests per IP per 15 minutes for login. Exceeding a limit returns HTTP 429 |
| Pagination | The village list is paginated (`utils/pagination.js`); the response includes the information needed to navigate pages |

### A.2 Response format

Successful responses are JSON containing `success: true` and the requested data.

Error responses always have this shape:

```json
{
  "success": false,
  "message": "Human readable message",
  "errors": [ "present only for client errors (4xx) that carry field details" ]
}
```

For status 500 and above the message is always `Internal Server Error`. Details are logged on the server together with the request ID and never sent to the client.

### A.3 Status codes

| Code | Meaning |
|---|---|
| 200 | Request succeeded |
| 201 | Resource created |
| 400 | Invalid input (Zod validation failed) |
| 401 | Authentication required, invalid or expired token, or wrong credentials |
| 403 | Authenticated but the role is not allowed, or CORS origin rejected |
| 404 | Resource or route not found |
| 409 | Conflict, for example a duplicate population record for the same village, year and source |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |
| 502, 503, 504 | Geocoding provider problems (see Part B) |

### A.4 Endpoint catalog

The same endpoints are described in machine-readable form in [openapi.yaml](openapi.yaml).

**System and authentication**

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | public | Greeting message |
| GET | `/health` | public | Health check, returns `{ "status": "ok", "version": "v1" }` |
| POST | `/api/v1/auth/register` | public | Create an account (body validated by `registerSchema`) |
| POST | `/api/v1/auth/login` | public, login limiter | Exchange credentials for a JWT (`loginSchema`) |

**Villages** (`/api/v1/villages`)

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/v1/villages` | public | List villages. Query validated by `queryVillageSchema` (filtering, pagination) |
| GET | `/api/v1/villages/:id` | public | Get one village by id or slug |
| POST | `/api/v1/villages` | ADMIN, EDITOR | Create a village |
| PATCH | `/api/v1/villages/:id` | ADMIN, EDITOR | Update a village |
| PATCH | `/api/v1/villages/:id/archive` | ADMIN, EDITOR | Archive a village (archived villages cannot be modified) |
| PATCH | `/api/v1/villages/:id/verify` | ADMIN, VERIFIER | Mark a village as verified |

**Village sub-resources**

Each sub-resource router is mounted by `village.routes.js` with `router.use('/:villageId/<name>', ...)`. Paths below are relative to `/api/v1/villages/:villageId`.

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/population` | public | Population history |
| POST | `/population` | ADMIN, EDITOR | Add a population record. Source is required, a duplicate village, year and source returns 409 |
| PATCH | `/population/:recordId` | ADMIN, EDITOR | Update a population record |
| GET | `/population/statistics` | public | Per-year statistics by raw SQL: number of sources, minimum, maximum |
| GET | `/geography` | public | Village geography |
| POST | `/geography` | ADMIN, EDITOR | Create the geography record (one per village) |
| PATCH | `/geography` | ADMIN, EDITOR | Update the geography record (no id, because there is one per village) |
| GET | `/history` | public | Historical events |
| POST | `/history` | ADMIN, EDITOR | Add a historical event |
| PATCH | `/history/:eventId` | ADMIN, EDITOR | Update a historical event |
| GET | `/landmarks` | public | Landmarks |
| POST | `/landmarks` | ADMIN, EDITOR | Add a landmark |
| PATCH | `/landmarks/:landmarkId` | ADMIN, EDITOR | Update a landmark |
| GET | `/culture` | public | Cultural characteristics |
| POST | `/culture` | ADMIN, EDITOR | Add a cultural characteristic |
| PATCH | `/culture/:cultureId` | ADMIN, EDITOR | Update a cultural characteristic |
| GET | `/agriculture` | public | Agricultural products |
| POST | `/agriculture` | ADMIN, EDITOR | Add an agricultural product |
| PATCH | `/agriculture/:productId` | ADMIN, EDITOR | Update an agricultural product |
| GET | `/facilities` | public | Public facilities |
| POST | `/facilities` | ADMIN, EDITOR | Add a public facility |
| PATCH | `/facilities/:facilityId` | ADMIN, EDITOR | Update a public facility |
| GET | `/geocoding` | ADMIN, EDITOR | Suggested coordinates from Nominatim (see Part B) |

**Notes**

- There are no DELETE endpoints. Villages are archived, and sub-resource records can only be created and updated.
- `validate(schema)` runs on registration, login, the village list query, and every create and update route. GET by id, archive, verify, the sub-resource lists and statistics have no schema, so their path parameters and queries are not validated.
- All `/api/v1` routes are covered by the general rate limiter, and login additionally by the login limiter.

---

## Part B: Consumed external API (Nominatim)

Decision record: [ADR-0004](../adr/0004-geocoding-provider-abstraction.md).

### B.1 Purpose

Suggest latitude and longitude for a village so editors do not have to look them up by hand. The suggestion is advisory and must be verified by a person.

### B.2 Outgoing request

```
GET https://nominatim.openstreetmap.org/search
    ?city=<village name>&format=jsonv2&limit=10&countrycodes=ps&namedetails=1
Headers: User-Agent: <GEOCODING_USER_AGENT>, Accept: application/json
```

- The search name is the village's English name when available, otherwise the Arabic name. It must be 2 to 150 characters.
- `GEOCODING_USER_AGENT` must identify the application and a contact (Nominatim policy). If it is not set, the API returns 503 without calling the provider.
- Map data attribution: `© OpenStreetMap contributors`.

### B.3 Response handling

1. The body must be a JSON array, otherwise HTTP 502.
2. Items are filtered to real settlements: category `place` with type city, town, village, hamlet, suburb, neighbourhood, quarter or residential, or an administrative boundary with one of those address types. Banks, hotels and other buildings are ignored.
3. The item's name (or one of its alternative names, or the first part of `display_name`) must equal the requested name after Unicode NFKC normalisation, trimming and lower-casing.
4. Latitude must be within -90 to 90 and longitude within -180 to 180, otherwise HTTP 502.
5. No match is a valid outcome and returns `location: null`.

### B.4 Result contract (service level)

```json
{
  "villageId": "string",
  "villageName": "Arabic current name",
  "governorate": "NABLUS",
  "location": {
    "latitude": 32.22,
    "longitude": 35.25,
    "displayName": "string",
    "provider": "Nominatim",
    "attribution": "© OpenStreetMap contributors"
  }
}
```

`location` is `null` when no matching settlement was found. The village can be addressed by id or by slug. An unknown village makes the service return `null`. The endpoint is `GET /api/v1/villages/:villageId/geocoding` and requires an ADMIN or EDITOR token.

### B.5 Error mapping

| Situation | HTTP | Message |
|---|---|---|
| Name shorter than 2 or longer than 150 characters | 400 | Invalid village name |
| Rate limit reached (a request is in flight or less than 1.1 s since the last one) | 429 | Geocoding rate limit reached. Please try later. |
| Invalid payload or coordinates from the provider | 502 | Invalid geocoding response |
| `GEOCODING_USER_AGENT` missing | 503 | Geocoding provider is not configured |
| Provider returned a non-2xx status | 503 | External geocoding provider unavailable |
| Network failure | 503 | Geocoding service unavailable |
| No answer within 4 seconds | 504 | Geocoding request timed out |

### B.6 Reliability controls

| Control | Value |
|---|---|
| Timeout | 4 seconds, request aborted with `AbortController` |
| Rate limit | One outgoing request every 1.1 seconds per process, never two at once |
| Cache | In-memory `Map`, key is the trimmed lower-case name, TTL 24 hours, maximum 500 entries, oldest inserted entry evicted, empty results cached |
| Cache before limit | A cache hit is returned before the rate-limit check and costs no provider request |
| Retries | None, by design |
| Failure isolation | Errors stay inside the integration and never affect other endpoints |

### B.7 Sequence

```mermaid
sequenceDiagram
    participant C as Client
    participant S as geocoding service
    participant DB as PostgreSQL
    participant P as nominatim provider
    participant N as Nominatim

    C->>S: suggestion for villageId or slug
    S->>DB: find village by id or slug
    DB-->>S: village or nothing
    alt village not found
        S-->>C: no result
    else village found
        S->>P: geocodeVillage with English name, else Arabic name
        alt cache hit and not expired
            P-->>S: cached location or null
        else cache miss
            P->>P: validate name, check configuration and 1.1 s interval
            P->>N: GET /search with city and countrycodes=ps
            N-->>P: JSON array
            P->>P: keep matching settlement, validate coordinates, store in cache
            P-->>S: location or null
        end
        S-->>C: villageId, villageName, governorate, location
    end
```

### B.8 Limitations

- Cache and rate limiter are per process. Several instances multiply the real request rate and each keeps its own cache. Redis or a shared limiter would be the next step.
- The cache disappears on restart and expired entries are only dropped when accessed or evicted by size.
- Matching by name can miss villages whose OpenStreetMap name differs from the stored one.
