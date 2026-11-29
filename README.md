# Qaryati
Palestinian Villages Knowledge Platform - Advanced Software Engineering, Fall 2026

Qaryati is a REST API that stores and serves structured knowledge about Palestinian villages: names and their origins, geography, population history with sources, historical events, landmarks, culture, agriculture and public facilities. Every population figure names its source, conflicting sources are kept side by side, and important changes are written to an audit log.

## Features

- Village profiles with status workflow (draft, published, verified, archived) and alternative names
- Population history by year with mandatory source and conflict detection
- Historical events, landmarks, cultural characteristics, agricultural products, public facilities and geography per village
- Role-based access: ADMIN, EDITOR, VERIFIER, VIEWER
- Coordinate suggestions from OpenStreetMap (Nominatim) with caching, timeout and rate limiting
- Audit trail for create, update, archive and verify operations

## Technology

| Layer | Choice |
|---|---|
| Runtime and framework | Node.js 20, Express 4 |
| Database and ORM | PostgreSQL 15, Prisma 5 |
| Validation | Zod |
| Security | JWT, bcryptjs, helmet, CORS allow-list, express-rate-limit |
| Tests | Node.js built-in test runner |
| Packaging | Docker and Docker Compose |

## Architecture at a glance

A modular monolith with a layered structure inside each feature module:

```
Client -> Routes -> Controller -> Service -> Prisma -> PostgreSQL
```

Full diagrams, module boundaries, ERD and decision records are in [docs/](docs/README.md).

## Quick start

```bash
git clone https://github.com/SaraMaher99/Qaryati.git
cd Qaryati
cp .env.example .env          # then edit the values
docker compose up --build
curl http://localhost:8000/health
```

Run the tests:

```bash
npm test
# or, inside Docker:
docker compose exec api sh -c "node --test tests/*.test.js"
```

Production-like environment (port 8001) and troubleshooting: [deployment guide](docs/architecture/deployment.md).

## Configuration

| Variable | Description |
|---|---|
| `POSTGRES_PASSWORD` | Database password |
| `DATABASE_URL` | Prisma connection string (host `db`) |
| `JWT_SECRET` | Token signing secret |
| `GEOCODING_USER_AGENT` | Identifies the app to Nominatim |
| `CORS_ORIGINS` | Comma-separated allowed browser origins |

`.env` is never committed. `.env.example` contains placeholders.

## API overview

- Base path: `/api/v1`
- Authentication: `Authorization: Bearer <token>` (token from `POST /api/v1/auth/login`)
- Health check: `GET /health`
- Errors: `{ "success": false, "message": "..." }`
- Rate limits: 100 requests per 15 minutes per IP, 5 failed login attempts per 15 minutes per IP

Conventions, status codes and the endpoint catalog: [External API design](docs/architecture/external-api.md). Machine-readable spec: [openapi.yaml](docs/architecture/openapi.yaml).

## Documentation

- [Documentation index](docs/README.md)
- [Architecture overview](docs/architecture/overview.md)
- [Modules, boundaries and dependencies](docs/architecture/modules.md)
- [Database ERD](docs/architecture/database-erd.md)
- [External API design](docs/architecture/external-api.md)
- [OpenAPI specification](docs/architecture/openapi.yaml)
- [Security](docs/architecture/security.md)
- [Deployment](docs/architecture/deployment.md)
- [Performance results](docs/architecture/performance.md)
- [Architecture Decision Records](docs/adr/README.md)
- [Technology stack and engineering decisions](docs/technology-stack.md)
- [Data quality, provenance and change history policy](docs/data-quality-policy.md)

## External API Integration

Qaryati integrates with the Nominatim (OpenStreetMap)
geocoding API to retrieve suggested geographic
coordinates for Palestinian villages.

### Reliability and Error Handling

- Timeout: External requests are aborted after 4 seconds.
- Network failures: Handled gracefully with HTTP 503.
- Timeout failures: Reported using HTTP 504.
- Rate limiting: Requests are limited to one external
  request approximately every 1.1 seconds per server process.
- Caching: Results are cached in memory for 24 hours.
- Provider abstraction: Nominatim integration is isolated
  from the village business logic.

### Retry Strategy

Automatic retries are intentionally disabled to avoid
unnecessary requests to the external provider and to
respect its usage limits.

When the provider is unavailable, the API returns an
appropriate error response. Clients may retry later.

### Limitations

Caching and rate limiting are implemented in memory
and are not shared across multiple server instances.

Geocoding results are suggestions and should be
verified before being treated as authoritative coordinates.

Map data attribution: © OpenStreetMap contributors.

More detail: [External API design](docs/architecture/external-api.md#part-b-consumed-external-api-nominatim).
