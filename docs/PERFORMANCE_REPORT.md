# Qaryati — Performance & Load Testing Report

**Author:** Sara Maher  
**Project:** Qaryati – Palestinian Villages Knowledge Platform  
**Course:** Advanced Software Engineering – Fall 2026  
**Branch:** `sara`  
**Date:** November 26, 2026  
**Tools:** Grafana k6, PostgreSQL, Prisma ORM, Node.js

## 1. Introduction

This report presents the performance and load testing activities conducted on the Qaryati REST API. The main objective was to evaluate system performance under concurrent requests, identify performance bottlenecks, implement an effective optimization, and measure its impact through before-and-after testing.

## 2. Testing Environment

| Component | Configuration |
|---|---|
| Operating System | Windows 10 Pro |
| Runtime | Node.js v24.14.1 |
| Database | PostgreSQL 17 |
| ORM | Prisma 5.22.0 |
| Load Testing Tool | k6 v2.4.0 |
| API Port | 8000 |
| Test Database | qaryati_performance |
| Initial Dataset | 10,000 synthetic villages |
| Deployment | Local environment |

The initial benchmarks were conducted against a dedicated local testing database without Docker due to installation issues on the testing machine. Additional Docker-based benchmarks were completed later and are reported in Section 15.

## 3. Performance Metrics

The following metrics were used to evaluate system performance:

- **Average Response Time:** Mean HTTP request duration.
- **p95 Response Time:** Time within which 95% of requests are completed.
- **Throughput:** Number of HTTP requests processed per second.
- **Error Rate:** Percentage of failed HTTP requests.

The selected performance thresholds were:

- p95 response time below 500 ms.
- HTTP error rate below 1%.
- Successful checks above 99%.

## 4. Read-Heavy Load Testing

The read-heavy test simulated concurrent users retrieving village information and searching for villages.

### Tested Endpoints

- GET /api/v1/villages?page=1&limit=20
- GET /api/v1/villages?search=Village

### Load Configuration

| Stage Duration | Target Virtual Users |
|---|---:|
| 30 seconds | 10 |
| 60 seconds | 30 |
| 60 seconds | 50 |
| 30 seconds | 0 |

Total test duration: 3 minutes.

### Baseline Results

| Metric | Before Optimization |
|---|---:|
| Average Response Time | 205.66 ms |
| p95 Response Time | 524.09 ms |
| Throughput | 34.78 requests/sec |
| Error Rate | 0% |
| Total Requests | 6,264 |
| Completed Iterations | 3,132 |

The baseline test exceeded the defined p95 threshold, demonstrating a performance limitation under concurrent read requests.

## 5. Bottleneck Identification

The village listing service performs two database operations for each request:

- Counting matching village records.
- Retrieving paginated village information.

Text searches also involve multiple fields and related alternative village names.

PostgreSQL EXPLAIN ANALYZE was used to investigate query execution.

The original selective search demonstrated:

- Sequential Scan on the Village table.
- 10,000 records examined.
- 9,999 records removed by filtering.
- One matching village.
- Aggregate completion time of approximately 72.80 ms.

These observations identified inefficient search execution and repeated database operations as potential contributors to increased response times.

An initial load test also encountered the API rate limit. The environment configuration was adjusted for local testing while preserving the default production limit.

## 6. Optimization Attempts

### 6.1 GIN Trigram Indexes

The PostgreSQL pg_trgm extension and GIN indexes were introduced experimentally to improve case-insensitive text searching.

Indexing alone did not improve the original combined search query, which continued to use a Sequential Scan.

### 6.2 UNION-Based Search

The search conditions were separated using UNION to allow PostgreSQL to use individual indexes.

For a selective search, the rewritten SQL query achieved an aggregate completion time of 0.880 ms and a total execution time of 1.538 ms.

However, the first API implementation transferred a large number of matching identifiers between PostgreSQL and Node.js, resulting in worse performance under the read-heavy workload.

### 6.3 Database-Level Pagination

A second implementation moved filtering and pagination into PostgreSQL to reduce the number of transferred identifiers.

Although this improved performance compared with the first optimization attempt, it remained slower than the original API implementation.

| Implementation | Average | p95 |
|---|---:|---:|
| Original | 205.66 ms | 524.09 ms |
| UNION V1 | 640.56 ms | 1,667.33 ms |
| UNION V2 | 471.12 ms | 1,302.79 ms |

Both experimental implementations were rejected based on the measured API performance.

## 7. Final Optimization — In-Memory Caching

The final optimization introduced an in-memory cache for village listing and search responses.

### Cache Configuration

- Data structure: JavaScript Map.
- Time to Live (TTL): 30 seconds.
- Maximum entries: 200.
- Cache keys include search, filtering, sorting, and pagination parameters.
- Cache invalidation after successful database write transactions.
- Cache version tracking to prevent outdated results from being stored after concurrent writes.

The original search implementation was restored, and the experimental GIN indexes were removed before the final caching benchmark.

This optimization reduces repeated database queries while preserving the existing REST API response structure.

## 8. Before and After Comparison

The same read-heavy load configuration was used to evaluate the caching implementation.

| Metric | Before | After Caching |
|---|---:|---:|
| Average Response Time | 205.66 ms | 2.36 ms |
| p95 Response Time | 524.09 ms | 4.57 ms |
| Throughput | 34.78 req/s | Approximately 49.31 req/s |
| Error Rate | 0% | 0% |
| Total Requests | 6,264 | 8,906 |
| Completed Iterations | 3,132 | 4,453 |
| Maximum Virtual Users | 50 | 50 |

### Performance Improvements

- Average response time decreased by approximately 98.85%.
- p95 response time decreased by approximately 99.13%.
- Completed iterations increased by approximately 42.18%.
- Throughput increased by approximately 41.8%.
- The error rate remained at 0%.
- The final implementation successfully met the defined response time threshold.

These improvements apply to the tested repeated-read workload.

## 9. Write Load Testing with Authentication

The write test evaluated authenticated village creation and update operations.

A dedicated test account with the EDITOR role was configured in the local testing database.

### Tested Endpoints

- POST /api/v1/auth/login
- POST /api/v1/villages
- PATCH /api/v1/villages/:id

The test authenticated once during setup and reused the JWT token for authorized write requests.

Test credentials were supplied through an environment variable rather than embedded in the k6 script.

### Load Configuration

| Stage Duration | Target Virtual Users |
|---|---:|
| 30 seconds | 5 |
| 60 seconds | 10 |
| 60 seconds | 20 |
| 30 seconds | 0 |

### Write Test Results

| Metric | Result |
|---|---:|
| Average Response Time | 10.89 ms |
| p95 Response Time | 18.22 ms |
| Throughput | 18.29 requests/sec |
| Error Rate | 0% |
| Total HTTP Requests | 3,305 |
| Completed Iterations | 1,652 |
| Successful Checks | 100% |
| Interrupted Iterations | 0 |

The authenticated write test successfully completed village creation and update operations under concurrent load.

The total request count includes the initial authentication request.

## 10. Cache Invalidation Validation

A functional test was performed to verify that cached search results were updated immediately after a successful write operation.

| Validation | Result |
|---|---:|
| Matching Villages Before Update | 1,657 |
| Matching Villages After Update | 1,656 |
| Cache Invalidation Passed | True |

The result confirmed that cached search results were invalidated successfully following the tested village update operation.

## 11. Project Deliverables

The following files were created or modified as part of the performance testing contribution:

| File | Purpose |
|---|---|
| performance/read-heavy.js | Read-heavy k6 load test |
| performance/write-test.js | Authenticated write load test |
| performance/seed.js | Synthetic test data generation |
| performance/results/ | Benchmark results |
| src/utils/cache.js | In-memory cache implementation |
| src/modules/villages/village.service.js | Cache integration and invalidation |
| src/middlewares/rateLimit.js | Configurable non-production API rate limit |
| src/index.js | Early environment configuration loading |
| docs/PERFORMANCE_REPORT.md | Performance testing report |

## 12. Limitations and Future Improvements

- Tests were performed locally rather than in Docker or a production deployment.
- The dataset consisted of synthetic village records.
- The read-heavy workload repeatedly requested the same endpoints and search terms, which favors caching.
- Cache entries are local to each server process.
- Changes performed outside the integrated village service may remain stale until cache expiration.
- Separate read and write tests were conducted; mixed-workload performance was not measured.
- Additional repeated benchmarks would improve confidence in the measured performance gains.

Future improvements may include distributed caching using Redis, more diverse search workloads, mixed read/write testing, automated cache invalidation tests, and performance testing in a Docker-based environment.

## 13. Conclusion

The performance testing process successfully identified limitations in the original read-heavy workload and evaluated multiple optimization strategies using measured results.

The final in-memory caching implementation achieved a substantial reduction in response times and increased throughput while maintaining a 0% error rate during the tested read workload.

Authenticated village creation and update operations were also successfully evaluated using k6 and JWT authentication.

The results demonstrate a measurable performance improvement for the tested workload, supported by documented benchmarks and functional cache invalidation validation.
## 14. Regression Testing

The existing project tests were executed using:

    node --test "tests/**/*.test.js"

Results:

- Total tests: 69
- Passed: 69
- Failed: 0
- Skipped: 0

All existing tests passed after the performance optimization.

### Latest Regression Testing Update

A subsequent regression test run on November 30, 2026, completed successfully with 73 passing tests and 0 failures.

Additionally, 12 API integration tests passed with 0 failures.

The earlier 69-test result above reflects the regression testing performed at the time of the performance optimization.

## 15. Docker-Based Performance Testing

### 15.1 Testing Environment

- Docker Desktop
- Docker Compose
- WSL 2
- Node.js 20
- PostgreSQL 15 Alpine
- Prisma ORM
- k6 Load Testing
- Dataset: 10,000 synthetic villages
- Cache TTL: 30 seconds
- Maximum cache entries: 200

The backend and database were successfully deployed
inside Docker containers.

PostgreSQL Alpine was used locally after encountering
an execution error in the original PostgreSQL image.

### 15.2 Read-Heavy Load Testing

Both tests used the same dataset, workload,
container configuration, and load profile.

- Maximum virtual users: 50
- Test duration: 3 minutes
- Caching was temporarily disabled for the baseline.
- The original cache implementation was restored
  after testing.

| Metric | Without Cache | With Cache |
|---|---:|---:|
| Average Response Time | 45.36 ms | 17.39 ms |
| p95 Response Time | 145.45 ms | 30.02 ms |
| Throughput | 45.46 req/s | 47.87 req/s |
| Total Requests | 8204 | 8648 |
| Error Rate | 0% | 0% |
| Successful Checks | 100% | 100% |

### 15.3 Performance Improvements

- Average response time reduced by approximately 61.66%.
- p95 response time reduced by approximately 79.36%.
- Throughput increased by approximately 5.31%.
- Both tests maintained a 0% HTTP error rate.

This comparison isolates the impact of caching
within the Docker-based testing environment.

### 15.4 Authenticated Write Load Testing

The write workload tested village creation and update
operations using JWT authentication and an EDITOR
test account.

- Maximum virtual users: 20
- Test duration: 3 minutes
- Caching enabled

| Metric | Result |
|---|---:|
| Average Response Time | 23.26 ms |
| p95 Response Time | 50.20 ms |
| Throughput | 17.77 req/s |
| Total Requests | 3229 |
| Error Rate | 0% |
| Successful Checks | 100% |
| Completed Iterations | 1614 |
| Interrupted Iterations | 0 |

### 15.5 Benchmark Artifacts

- performance/results/docker-read-before.json
- performance/results/docker-read-after.json
- performance/results/docker-write-test.json

### 15.6 Docker Testing Conclusion

All three Docker-based load tests completed
successfully with a 0% HTTP error rate and
100% successful checks.

Caching significantly reduced read latency
under the tested workload.

Authenticated write operations also maintained
low response times.

The original local benchmark results were retained
for documentation and comparison.

These findings apply to the tested development
environment and workload and do not represent
production capacity guarantees.