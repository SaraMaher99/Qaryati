# Modules, Boundaries and Dependencies

## 1. Source layout

```
src/
├── index.js                 app bootstrap: middleware, routers, error handler
├── config/prisma.js         shared Prisma client
├── middlewares/             auth.middleware.js, rateLimit.js, validate.js
├── utils/                   ApiError.js, pagination.js, cache.js
├── integrations/geocoding/  controller, routes, service, nominatim.provider.js
└── modules/
    ├── auth/  villages/  population/  history/  landmarks/
    └── culture/  agriculture/  facilities/  geography/
```

## 2. Layer responsibilities

| Layer | Files | Responsibility | May depend on |
|---|---|---|---|
| Routes | `*.routes.js` | Declare endpoints and attach middleware | Controller, middlewares |
| Validation | `*.validation.js` | Zod schemas for body, query and params | `zod` |
| Controller | `*.controller.js` | Translate HTTP to a service call and back | Service, `utils` |
| Service | `*.service.js` | Business rules, Prisma queries, transactions, audit entries | `config/prisma`, `utils`, integrations |
| Integration | `integrations/*` | Talk to external systems behind a provider | `config/prisma` (read only), `fetch` |
| Middleware | `middlewares/*` | Shared security and validation | `config/prisma`, `jsonwebtoken` |
| Config / Utils | `config/*`, `utils/*` | Shared infrastructure and helpers | none |

## 3. Module catalog

The data column follows the naming convention between modules and Prisma models in [database-erd.md](database-erd.md).

| Module | Primary data | Purpose |
|---|---|---|
| `auth` | `User` | Registration, login, token issue |
| `villages` | `Village`, `VillageName` | Core village entity. A village is created as DRAFT, set to VERIFIED by verify and to ARCHIVED by archive (PUBLISHED exists in the enum but no endpoint sets it). Alternative names are created together with the village. Paginated and cached list and search |
| `population` | `PopulationRecord` | Population by year with mandatory source, conflict detection, per-year statistics (raw SQL) |
| `history` | `HistoricalEvent` | Historical events with optional source |
| `landmarks` | `Landmark` | Archaeological, religious, natural and other landmarks |
| `culture` | `CulturalCharacteristic` | Crafts, food and agricultural practices |
| `agriculture` | `AgriculturalProduct` | Crops, olives, livestock and seasons |
| `facilities` | `PublicFacility` | Schools, clinics, mosques, municipality and more |
| `geography` | `VillageGeography` | Coordinates, elevation, area, nearby villages and cities |
| `integrations/geocoding` | none (reads `Village`) | Suggests coordinates through Nominatim |

## 4. Boundary rules

1. **Dependency direction is one way:** Routes, then Controller, then Service, then Prisma. A lower layer never imports a higher one.
2. **Only services touch the database.** Controllers contain no Prisma calls. The one shared exception is `authenticate`, which loads the current user.
3. **Modules do not import another module's controller, routes or validation.** If a module needs data from another, it calls that module's service or queries through Prisma.
4. **Request bodies are validated with Zod** (`validate(schema)`) before reaching a controller. Validated data travels in `res.locals.validated`. Routes without a schema are listed under open points.
5. **External systems stay in `src/integrations`.** Business modules never construct provider URLs or parse provider responses.
6. **External calls never run inside a database transaction.**
7. **Controllers return safe fields only.** For users, Prisma `select` excludes `passwordHash`.
8. **Sub-resource reads respect village visibility.** Read functions take `canSeePrivate` from the controller (ADMIN, EDITOR and VERIFIER only) and look the village up with a status filter when it is false.

## 5. Dependency graph

```mermaid
flowchart TB
    subgraph Feature["Feature modules (auth, villages, population, history, landmarks, culture, agriculture, facilities, geography)"]
        R["routes"] --> K["controller"] --> S["service"]
        V["validation (Zod)"]
    end

    MW["middlewares<br/>auth, rateLimit, validate"]
    UT["utils<br/>ApiError, pagination"]
    CFG["config/prisma.js"]
    INT["integrations/geocoding"]
    DB[("PostgreSQL")]
    EXT["Nominatim"]

    R --> MW
    R --> V
    K --> UT
    S --> UT
    S --> CFG
    MW --> CFG
    INT --> CFG
    CFG --> DB
    INT --> EXT
```

## 6. Third-party runtime dependencies

| Package | Version | Purpose |
|---|---|---|
| express | ^4.18.2 | HTTP server, routing, middleware |
| @prisma/client | ^5.10.0 | Database client generated from `schema.prisma` |
| pg | ^8.11.3 | PostgreSQL driver |
| zod | ^4.6.7 | Request validation |
| jsonwebtoken | ^9.0.3 | JWT signing and verification |
| bcryptjs | ^3.0.3 | Password hashing |
| helmet | ^8.3.0 | Security headers |
| cors | ^2.8.6 | Origin allow-list |
| express-rate-limit | ^7.5.1 | Request throttling |
| morgan | ^1.12.1 | HTTP request logging |
| dotenv | ^16.3.1 | Load `.env` |

Development: `prisma` ^5.10.0 (CLI), `nodemon` ^3.0.2 (auto-restart). `body-parser` is pinned to 1.20.9 through npm `overrides`.

## 7. Infrastructure and external dependencies

| Dependency | Version / location | Used for |
|---|---|---|
| Node.js | 20 (`node:20` image) | Runtime |
| PostgreSQL | 15 (`postgres:15` image) | Primary storage |
| Docker and Compose | any current version | Reproducible environments |
| Nominatim | `https://nominatim.openstreetmap.org/search` | Coordinate suggestions, see [external-api.md](external-api.md) |

## 8. Open points

- `geography.schema.ts` is an unused TypeScript file: the project is CommonJS with no TypeScript build, and `geography.validation.js` is the schema that runs. The two differ (the `.ts` file has no `locationDescriptionEn` and does not trim). Delete it.
- `facilities.validation.js` reads its enum from `FacilityType` in `@prisma/client`, so the Prisma client must be generated before the validation file is loaded (tests included). The other modules write their enums by hand.
- `Village` and `VillageGeography` both store coordinates, elevation, area and location text. See [database-erd.md](database-erd.md#design-notes-and-open-issues).
- Boundary rules 2 and 3 are conventions. They can be enforced with ESLint import rules.
- Routes without `validate`: GET by id, archive, verify, the sub-resource lists and statistics. Path parameters and list queries reach the controller unchecked.
- `src/index.js` calls `app.listen` on import and does not export the app. Tests that import it would open a port. Export `app` and listen only when `require.main === module`.
- `utils/ApiError.js` is not used by any service, which create errors with `error.statusCode`. Choose one error convention.
- `utils/cache.js` is cleared by `village.service.js` only. Any other code that changes `Village` rows must call the same invalidation, otherwise lists stay stale for up to 30 seconds.