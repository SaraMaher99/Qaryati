# ADR-0006: In-memory cache for village list and search

- Status: Accepted
- Documented: 2026-11-28

## Context

`GET /api/v1/villages` runs two database queries per request (a count and one page of results with the alternative names). Text search uses a case-insensitive `contains` match on five fields, including the related alternative names. With 10,000 villages, `EXPLAIN ANALYZE` showed a sequential scan of the `Village` table (10,000 rows examined, 9,999 removed by the filter, about 72.80 ms for a selective search).

Under a k6 read test with up to 50 virtual users the original implementation missed the agreed target (p95 below 500 ms): 524.09 ms on the local machine. The measurements are in [performance.md](../architecture/performance.md).

## Decision

Cache the responses of the village list and search in memory (`src/utils/cache.js`, used by `village.service.js`).

- Storage: JavaScript `Map`. Time to live 30 seconds, at most 200 entries. When the cache is full the oldest inserted entry is removed. Expired entries are dropped when they are read.
- Key: page, limit, sort column, sort order, governorate, status, search text and whether the caller may see non-public villages. Public and privileged callers therefore never share an entry.
- Invalidation: after every successful village write (create, update, archive, verify) the whole cache is cleared. The call happens after the database transaction has committed.
- Race protection: a version counter is read before the queries and compared before storing the result. If a write happened in between, the possibly stale result is not cached.
- The original search query stays as it was. The experimental indexes were removed.

## Alternatives considered

| Alternative | Result (local run, same read-heavy profile) | Decision |
|---|---|---|
| GIN trigram indexes (`pg_trgm`) | The combined search query still used a sequential scan | Rejected, indexes removed |
| Search rewritten with `UNION` (version 1) | Average 640.56 ms, p95 1,667.33 ms. Fast in SQL alone (1.538 ms) but many identifiers moved between PostgreSQL and Node.js | Rejected |
| `UNION` with pagination in the database (version 2) | Average 471.12 ms, p95 1,302.79 ms. Better than version 1, slower than the original | Rejected |
| Redis shared cache | Not measured. Needs extra infrastructure | Deferred, listed as a future step |
| Keep the original implementation | Average 205.66 ms, p95 524.09 ms, above the threshold | Rejected |

## Consequences

Positive
- Docker run: average response time 45.36 ms to 17.39 ms and p95 145.45 ms to 30.02 ms. Local run: average 205.66 ms to 2.36 ms and p95 524.09 ms to 4.57 ms. The error rate stayed at 0%.
- No new infrastructure and no change to the response format.
- The invalidation test passed: a search returned 1,657 matches before an update and 1,656 after it.

Negative
- Each server process has its own cache, and it is lost on restart. With several instances an update clears only the cache of the instance that handled it, so other instances can serve data up to 30 seconds old.
- Changes made outside `village.service.js` (for example a direct database script) are not seen until the entry expires.
- The test workload repeats the same URLs, so it favours caching. Searches with many different terms gain less.
- Every village write empties the whole cache, which is simple but wasteful under frequent writes.

## Related

- [Performance results](../architecture/performance.md)
- [ADR-0002](0002-postgresql-prisma-orm.md) (database and indexes)
- [ADR-0004](0004-geocoding-provider-abstraction.md) (the separate geocoding cache)
- `docs/technology-stack.md`, section 14