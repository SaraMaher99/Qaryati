# Qaryati
Palestinian Villages Knowledge Platform - Advanced Software Engineering, Fall 2026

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