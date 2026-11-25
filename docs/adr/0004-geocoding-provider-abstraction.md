# ADR-0004: Geocoding behind a provider abstraction with cache, timeout and rate limit

- Status: Accepted
- Documented: 2026-11-24

## Context

Editors need a suggested latitude and longitude when they add a village. OpenStreetMap's Nominatim service can provide one for free, but its usage policy allows roughly one request per second, requires an identifying `User-Agent`, and requires attribution. The service is outside our control and may be slow or unavailable.

## Decision

Integrate Nominatim through `src/integrations/geocoding`, split into a controller, routes, a service and a provider.

- **Provider isolation:** only `nominatim.provider.js` knows the Nominatim URL, query format and response shape. The service asks it for `geocodeVillage(name)`.
- **Timeout:** requests are aborted after 4 seconds (reported as HTTP 504).
- **Local rate limit:** at most one outgoing request per 1.1 seconds per process, and never two in flight. Excess calls fail fast with HTTP 429.
- **Cache:** in-memory `Map`, 24 hour TTL, 500 entries maximum, oldest inserted entry evicted first. Empty results are cached too. Cached answers are returned before any rate-limit check.
- **No automatic retries**, to protect the provider and respect its limits.
- **Result filtering:** only settlements are accepted (city, town, village, hamlet, suburb, neighbourhood, quarter, residential), and the name must match, so a bank or hotel with the same name is never returned.
- **Configuration:** `GEOCODING_USER_AGENT` is mandatory. Without it the API answers HTTP 503.
- **Attribution** (`© OpenStreetMap contributors`) is included in every result.
- The result is a suggestion for a human to verify, not authoritative data.

## Alternatives considered

1. **Commercial geocoder (for example Google Maps).** Better coverage, but needs an API key, billing and has licence restrictions on storing results.
2. **Manual coordinates only.** No external dependency, but slower data entry and more typing errors.
3. **Redis for the cache.** Shared across instances and survives restarts, but adds infrastructure for a feature with low traffic.
4. **Retry with back-off.** Better resilience, but multiplies load on a free public service.

## Consequences

Positive
- Provider can be replaced by writing another module with the same `geocodeVillage` contract.
- Failures are mapped to clear HTTP codes (400, 429, 502, 503, 504) and never block the rest of the API.
- External calls stay outside database transactions.

Negative
- Cache and rate limiter are per process. Running several instances multiplies the real request rate to Nominatim and each instance has its own cache.
- Cache is lost on restart and is not cleaned in the background (expired entries are only ignored on access and removed when the size limit forces eviction).
- Name-based matching can still miss villages whose OpenStreetMap name differs from the stored name.

## Related

- [External API design](../architecture/external-api.md)
- `docs/technology-stack.md`, sections 9 and 14
