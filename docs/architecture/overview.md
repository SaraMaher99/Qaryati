# Architecture Overview

Qaryati is a REST API that stores and serves structured knowledge about Palestinian villages. It runs as one Node.js/Express application backed by PostgreSQL and calls one external service, Nominatim (OpenStreetMap), to suggest coordinates.

Decision record: [ADR-0001](../adr/0001-modular-monolith-layered-architecture.md).

## 1. System context

```mermaid
flowchart LR
    Users["API consumers<br/>(frontend client, admins, editors, verifiers)"]
    API["Qaryati API<br/>Node.js 20 + Express"]
    DB[("PostgreSQL 15")]
    OSM["Nominatim<br/>(OpenStreetMap geocoding)"]

    Users -- "HTTP / JSON<br/>/api/v1" --> API
    API -- "Prisma ORM and SQL" --> DB
    API -- "HTTPS GET /search" --> OSM
```

## 2. Components inside the API

```mermaid
flowchart TB
    Client["HTTP client"]

    subgraph API["Qaryati API (single Node.js process)"]
        direction TB
        GMW["Global middleware<br/>helmet, CORS allow-list, request ID,<br/>morgan logging, rate limiting"]
        RT["Routes<br/>/api/v1/auth, /api/v1/villages"]
        RMW["Route middleware<br/>authenticate / authorize, Zod validate"]
        CTRL["Controllers"]
        SVC["Services<br/>business rules, transactions, audit"]
        INT["Integrations<br/>geocoding service and Nominatim provider<br/>(cache, timeout, rate limit)"]
        PRISMA["config/prisma.js<br/>shared Prisma client"]
        ERR["Global error handler"]
    end

    DB[("PostgreSQL")]
    EXT["Nominatim API"]

    Client --> GMW --> RT --> RMW --> CTRL --> SVC
    SVC --> PRISMA --> DB
    SVC --> INT --> EXT
    INT --> PRISMA
    CTRL -.-> ERR
```

Feature modules (`auth`, `villages`, `population`, `history`, `landmarks`, `culture`, `agriculture`, `facilities`, `geography`) each contain their own routes, controller, service and validation. See [modules.md](modules.md).

## 3. Request lifecycle (authenticated write)

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Global middleware
    participant R as Route middleware
    participant K as Controller
    participant S as Service
    participant P as Prisma and PostgreSQL

    C->>G: HTTP request with Bearer token
    G->>G: helmet, CORS, X-Request-ID, rate limit
    G->>R: forward
    R->>P: authenticate - verify JWT, load user
    R->>R: authorize by role, validate input with Zod
    R->>K: validated data in res.locals.validated
    K->>S: call service
    S->>P: transaction - check rules, write record, write AuditLog
    P-->>S: result
    S-->>K: result
    K-->>C: JSON response
```

Errors at any step reach the global error handler, which returns `{ "success": false, "message": ... }`. Responses with status 500 or above use a generic message and never expose internals.

## 4. Cross-cutting concerns

| Concern | Approach | Where |
|---|---|---|
| Authentication | JWT (HS256, 1 hour), user reloaded from DB per request | `middlewares/auth.middleware.js` |
| Authorization | Role-based: ADMIN, EDITOR, VERIFIER, VIEWER | `authorize(...roles)` |
| Validation | Zod schemas per module, run before controllers | `middlewares/validate.js`, `*.validation.js` |
| Rate limiting | 100 requests / 15 min / IP, login 5 failed / 15 min / IP | `middlewares/rateLimit.js` |
| Logging | Morgan with level, request ID, method, path, status, duration | `src/index.js` |
| Request tracing | `crypto.randomUUID()` in `req.requestId`, returned as `X-Request-ID` | `src/index.js` |
| Errors | Central handler, status clamped to 400 to 599, generic 500 message | `src/index.js` |
| Auditing | `AuditLog` row written in the same transaction as the change | services |
| Caching | In-memory geocoding cache, 24 h, 500 entries | `nominatim.provider.js` |
| Configuration | Environment variables, `.env` excluded from Git | `.env.example` |

## 5. Technology summary

| Layer | Choice |
|---|---|
| Runtime | Node.js 20 |
| Web framework | Express 4 |
| Database | PostgreSQL 15 |
| ORM | Prisma 5 (plus `$queryRaw` for aggregates) |
| Validation | Zod 4 |
| Security | helmet, cors, express-rate-limit, jsonwebtoken, bcryptjs |
| Logging | morgan and console |
| Tests | Node.js built-in test runner and `node:assert/strict` |
| Packaging | Docker and Docker Compose |

## 6. Runtime topology

Two Compose files provide two environments. See [deployment.md](deployment.md).

- `docker-compose.yml`: development, with nodemon, source mounted into the container, API on port 8000.
- `docker-compose.prod.yml`: production-like, with an image built from the `Dockerfile`, `npm start`, API on host port 8001 and a database health check.

## 7. Known limitations

- Rate limiter and geocoding cache are in-memory, so they are per instance.
- Schema is applied with `prisma db push`, with no migration history.
- Both environments read the same `.env` file.
- Verification applies to the village, not to individual population records.

Details and mitigations: [security.md](security.md), [ADR index](../adr/README.md).

## 8. Related documents

- [Modules, boundaries and dependencies](modules.md)
- [Database ERD](database-erd.md)
- [External API design](external-api.md)
- [Security](security.md)
- [Deployment](deployment.md)
- [Performance results](performance.md)
