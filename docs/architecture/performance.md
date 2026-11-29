# Performance Results

Load testing was done with Grafana k6 by Sara Maher on branch `sara`. The original report is `docs/PERFORMANCE_REPORT.md` on that branch (dated 2026-11-26). This document summarises it, and the raw k6 summaries are in `performance/results/`.

## 1. Test environments

Two environments were measured, and both used the same dataset and load profiles.

| Item | Local run | Docker run |
|---|---|---|
| OS / host | Windows 10 Pro, no Docker (Docker had installation problems on this machine) | Docker Desktop with WSL 2 |
| Runtime | Node.js v24.14.1 | Node.js 20 |
| Database | PostgreSQL 17, database `qaryati_performance` | PostgreSQL 15 Alpine |
| ORM | Prisma 5.22.0 | Prisma |
| Load tool | k6 v2.4.0 | k6 |
| API port | 8000 | 8000 |
| Dataset | 10,000 synthetic villages | 10,000 synthetic villages |

Notes:
- The Docker run used the Alpine PostgreSQL image because the standard `postgres:15` image failed to start on the testing machine. The repository's Compose files still use `postgres:15`.
- The Docker run is the closer match to the documented environment (Node 20, PostgreSQL 15, see [deployment.md](deployment.md)), so it is the headline result in this document.
- Test data comes from `performance/seed.js` (slugs `perf-test-village-N`, governorate NABLUS, status PUBLISHED).

Pass criteria for every run:

| Metric | Threshold |
|---|---|
| p95 response time | below 500 ms |
| HTTP error rate | below 1% |
| Successful checks | above 99% |

## 2. Method

- Scripts: `performance/read-heavy.js` and `performance/write-test.js`. Each iteration ends with `sleep(1)`.
- Each configuration was run once. No repeated runs or medians are available.
- The API rate limiter (100 requests per IP per 15 minutes) blocked the first attempt, so a configurable non-production limit was added in `src/middlewares/rateLimit.js`. The default limit is unchanged.
- The write test logs in once in `setup()` with an EDITOR test account and reuses the JWT. The password is passed through the `TEST_PASSWORD` environment variable and is not stored in the script.
- For the Docker "without cache" baseline, caching was switched off temporarily and the original implementation was restored afterwards.

## 3. Scenarios measured

| ID | Scenario | Endpoints | Load profile (3 minutes) |
|---|---|---|---|
| R1 | Read-heavy: list and search villages | `GET /api/v1/villages?page=1&limit=20` and `GET /api/v1/villages?search=Village` | 30 s to 10 VUs, 60 s to 30, 60 s to 50, 30 s to 0 |
| W1 | Authenticated writes | `POST /api/v1/auth/login` (once), `POST /api/v1/villages`, `PATCH /api/v1/villages/:id` | 30 s to 5 VUs, 60 s to 10, 60 s to 20, 30 s to 0 |

Not measured: `/health`, village by id or slug, population statistics (the raw SQL aggregation), population writes, mixed read and write traffic. Geocoding is not load-tested on purpose, because the provider is limited to one request every 1.1 seconds (see [external-api.md](external-api.md)).

## 4. Results: Docker environment

**R1 read-heavy, 50 virtual users**

| Metric | Without cache | With cache | Change |
|---|---|---|---|
| Average response time | 45.36 ms | 17.39 ms | -61.66% |
| p95 response time | 145.45 ms | 30.02 ms | -79.36% |
| Throughput | 45.46 req/s | 47.87 req/s | +5.3% |
| Total requests | 8,204 | 8,648 | |
| Error rate | 0% | 0% | |
| Successful checks | 100% | 100% | |

**W1 authenticated writes, 20 virtual users, cache enabled**

| Metric | Result |
|---|---|
| Average response time | 23.26 ms |
| p95 response time | 50.20 ms |
| Throughput | 17.77 req/s |
| Total requests | 3,229 |
| Completed iterations | 1,614 (0 interrupted) |
| Error rate | 0% |
| Successful checks | 100% |

All thresholds were met in the Docker run.

## 5. Results: local environment (Windows, no Docker)

**R1 read-heavy, 50 virtual users**

| Metric | Before cache | After cache | Change |
|---|---|---|---|
| Average response time | 205.66 ms | 2.36 ms | -98.85% |
| p95 response time | 524.09 ms | 4.57 ms | -99.13% |
| Throughput | 34.78 req/s | about 49.31 req/s | +41.8% |
| Total requests | 6,264 | 8,906 | |
| Completed iterations | 3,132 | 4,453 | +42.18% |
| Error rate | 0% | 0% | |

The local baseline missed the p95 threshold (524.09 ms against 500 ms). The cached version met it.

**W1 authenticated writes, 20 virtual users**

| Metric | Result |
|---|---|
| Average response time | 10.89 ms |
| p95 response time | 18.22 ms |
| Throughput | 18.29 req/s |
| Total requests | 3,305 (includes the login request) |
| Completed iterations | 1,652 (0 interrupted) |
| Error rate | 0% |
| Successful checks | 100% |

## 6. Reading the numbers correctly

- **The two environments disagree on the size of the gain.** Locally the cache cuts latency by about 99%, in Docker by 62% (average) and 79% (p95). The baselines differ a lot (205 ms locally, 45 ms in Docker), so quote the Docker figures as the main result and the local ones as a second run.
- **The workload favours caching.** The test requests the same two URLs again and again, so most responses are cache hits. A workload with many different search terms would see a smaller gain.
- **Throughput does not show capacity.** Every virtual user waits one second per iteration, so requests per second is set mainly by the load profile. Compare response times, not requests per second.
- **Single run each**, on one machine, with synthetic data.
- Write latency in the Docker run (p95 50 ms) is higher than in the local run (p95 18 ms), which shows how much the environment alone changes the numbers.

## 7. Bottleneck analysis and optimisation history

**Diagnosis.** The village list endpoint runs two queries per request (a count and a page of results), and text search covers several fields plus alternative names. `EXPLAIN ANALYZE` on a selective search showed a sequential scan over the `Village` table: 10,000 rows examined, 9,999 removed by the filter, one row returned, about 72.80 ms for the aggregate.

**Attempts** (local environment, same read-heavy profile):

| Implementation | Average | p95 | Outcome |
|---|---|---|---|
| Original | 205.66 ms | 524.09 ms | Baseline |
| GIN trigram indexes (`pg_trgm`) | not benchmarked | not benchmarked | No effect: the combined search query still used a sequential scan. Indexes removed |
| `UNION` search, version 1 | 640.56 ms | 1,667.33 ms | Rejected. The SQL was fast alone (0.880 ms aggregate, 1.538 ms total) but moving many identifiers between PostgreSQL and Node.js made the API slower |
| `UNION` search, version 2 (pagination in the database) | 471.12 ms | 1,302.79 ms | Rejected. Better than version 1, still slower than the original |
| In-memory cache | 2.36 ms | 4.57 ms | **Adopted** |

**Final design.** An in-memory cache for village list and search responses (`src/utils/cache.js`, used from `village.service.js`):

- JavaScript `Map`, TTL 30 seconds, at most 200 entries.
- The key includes search, filters, sorting and pagination.
- The cache is invalidated after every successful write transaction.
- A cache version counter stops a stale result from being stored when a write happens during a read.
- The original search query was restored and the experimental indexes were dropped before the final benchmark.

**Invalidation check.** A search returned 1,657 matching villages before an update and 1,656 after it, so the cached result was refreshed right after the write (test passed).

**Regression.** The existing suite passed after the change (`node --test "tests/**/*.test.js"`): 69 tests, 69 passed, 0 failed.

## 8. Limitations

- Synthetic data, one machine, one run per configuration.
- Cache entries live in each server process and are lost on restart. With several instances each one has its own cache.
- Changes made outside the village service stay stale until the 30 second TTL expires.
- Read and write tests were run separately. Mixed traffic was not measured.
- Population statistics, village-by-id and the other endpoints were not load-tested.
- Index effectiveness was only examined for the village search. The remaining indexes are described in [database-erd.md](database-erd.md).

Suggested next steps from the test author: Redis for a shared cache, more varied search terms, mixed read and write traffic, automated cache invalidation tests and repeated runs.

## 9. Files and how to reproduce

| File | Purpose |
|---|---|
| `performance/read-heavy.js` | k6 read-heavy test (R1) |
| `performance/write-test.js` | k6 authenticated write test (W1) |
| `performance/seed.js` | Node.js and Prisma script that inserts 10,000 synthetic villages |
| `performance/results/docker-read-before.json` | Docker read test without cache |
| `performance/results/docker-read-after.json` | Docker read test with cache |
| `performance/results/docker-write-test.json` | Docker write test |
| `docs/PERFORMANCE_REPORT.md` | Original report (branch `sara`) |

```bash
# 1. point DATABASE_URL at a dedicated test database, then insert the data
node performance/seed.js

# 2. start the API with the test-only rate limit setting (see src/middlewares/rateLimit.js)

# 3. read test
k6 run --summary-export=performance/results/read.json performance/read-heavy.js

# 4. write test (needs an EDITOR account, email performance@qaryati.test)
k6 run -e TEST_PASSWORD=<password> performance/write-test.js
```

Screenshots of the k6 summaries can be stored in `docs/images/` and linked here.

## 10. Related

- [Database ERD](database-erd.md) for the indexes
- [Architecture overview](overview.md)
- [Deployment](deployment.md)
