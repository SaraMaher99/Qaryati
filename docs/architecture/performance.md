# Performance Results

> **Status:** template. The final measurements are added here once the load tests are run against the final build. Cells marked `TBD` are filled with measured values only.

## 1. Test environment

| Item | Value |
|---|---|
| Date | TBD |
| Commit / tag | TBD |
| Environment | `docker-compose.prod.yml` (production-like), API on port 8001 |
| Host (CPU, RAM, OS) | TBD |
| Database | PostgreSQL 15, volume `pgdata_prod`, dataset size TBD rows |
| Tool and version | TBD (for example k6, JMeter or autocannon) |

## 2. Method

- Warm-up before each run, then a fixed duration with a fixed number of virtual users.
- Each scenario is run three times, and the median run is reported.
- Rate limiting is active (100 requests per IP per 15 minutes, login 5 per 15 minutes). For load tests, raise or disable the limiter in a test-only configuration and state that here, otherwise most requests return 429.
- Geocoding is measured twice: cold (provider call) and warm (cache hit). The provider is limited to one request every 1.1 seconds, so it is not load-tested.

## 3. Scenarios

| ID | Scenario | Endpoint |
|---|---|---|
| S1 | Baseline, no database | `GET /health` |
| S2 | Village list with pagination and filters | `GET /api/v1/villages` |
| S3 | Village by id or slug | `GET /api/v1/villages/:id` |
| S4 | Population statistics (raw SQL aggregation) | `GET /api/v1/villages/:villageId/population/statistics` |
| S5 | Authenticated write with audit entry (transaction) | `POST /api/v1/villages/:villageId/population` with an ADMIN or EDITOR token. Use a distinct year or source per request, otherwise the unique key returns 409 |
| S6 | Geocoding suggestion, cold and cached | `GET /api/v1/villages/:villageId/geocoding` with an ADMIN or EDITOR token |

## 4. Results

| Scenario | VUs | Duration | Requests/s | p50 (ms) | p95 (ms) | p99 (ms) | Error rate |
|---|---|---|---|---|---|---|---|
| S1 | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| S2 | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| S3 | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| S4 | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| S5 | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| S6 cold | 1 | TBD | TBD | TBD | TBD | TBD | TBD |
| S6 cached | TBD | TBD | TBD | TBD | TBD | TBD | TBD |

Raw output files and screenshots are stored in `docs/images/` and linked here.

## 5. Query analysis

Before changing indexes, run `EXPLAIN ANALYZE` on the slowest queries (name search, population statistics) and record the plans here. The indexing strategy and its known weaknesses are described in [database-erd.md](database-erd.md) and `docs/technology-stack.md` section 13.

## 6. Findings and recommendations

TBD after the runs: bottlenecks, comparison with the targets the team agreed, and the changes made or deferred.
