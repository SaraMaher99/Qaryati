
# Qaryati REST API Documentation

- **Spec:** [`openapi.yaml`](./openapi.yaml) (OpenAPI 3.0.3, 33 operations)
- **Design review:** [`design-review.md`](./design-review.md)
- **Base URL:** `http://localhost:8000`
- **API prefix:** `/api/v1`

## Importing into Apidog

1. Open Apidog → Project → Settings → Import Data → OpenAPI/Swagger.
2. Choose `docs/api/openapi.yaml`.
3. Use Smart merge when updating an existing project.
4. Endpoints are grouped into Auth, Villages, Population, Geography, History, Landmarks, Culture, Agriculture, Facilities, Geocoding, and System.
5. Create a local environment with base URL `http://localhost:8000`.
6. Run `POST /api/v1/auth/login` to obtain a JWT.
7. Set the JWT in the Authorization Bearer Token configuration for protected endpoints.

## Endpoint Summary

`PUBLIC` means no JWT is required.

`PROTECTED` means authentication and the specified role are required.

All paths in this table are relative to the API prefix `/api/v1`, except `/health`.

| Method | Path | Access | Success | Notes |
|---|---|---|---|---|
| POST | `/auth/register` | PUBLIC | 201 | Registers a VIEWER |
| POST | `/auth/login` | PUBLIC | 200 | Returns a JWT |
| GET | `/villages` | PUBLIC | 200 | Search, filtering, sorting, pagination |
| POST | `/villages` | ADMIN, EDITOR | 201 | Creates a DRAFT village |
| GET | `/villages/{id}` | PUBLIC | 200 | Supports ID or slug |
| PATCH | `/villages/{id}` | ADMIN, EDITOR | 200 | Partial update |
| PATCH | `/villages/{id}/publish` | ADMIN, EDITOR | 200 | Publishes DRAFT; conflicts return 409 |
| PATCH | `/villages/{id}/verify` | ADMIN, VERIFIER | 200 | Marks village VERIFIED |
| PATCH | `/villages/{id}/archive` | ADMIN, EDITOR | 200 | Archives village |
| GET/POST | `/villages/{villageId}/population` | GET PUBLIC / POST ADMIN, EDITOR | 200 / 201 | Population history |
| PATCH | `/villages/{villageId}/population/{recordId}` | ADMIN, EDITOR | 200 | Update population |
| GET | `/villages/{villageId}/population/statistics` | PUBLIC | 200 | Raw SQL statistics |
| GET/POST | `/villages/{villageId}/geography` | GET PUBLIC / POST ADMIN, EDITOR | 200 / 201 | Geographic information |
| PATCH | `/villages/{villageId}/geography` | ADMIN, EDITOR | 200 | Update geography |
| GET/POST | `/villages/{villageId}/history` | GET PUBLIC / POST ADMIN, EDITOR | 200 / 201 | Historical events |
| PATCH | `/villages/{villageId}/history/{eventId}` | ADMIN, EDITOR | 200 | Update event |
| GET/POST | `/villages/{villageId}/landmarks` | GET PUBLIC / POST ADMIN, EDITOR | 200 / 201 | Landmarks |
| PATCH | `/villages/{villageId}/landmarks/{landmarkId}` | ADMIN, EDITOR | 200 | Update landmark |
| GET/POST | `/villages/{villageId}/culture` | GET PUBLIC / POST ADMIN, EDITOR | 200 / 201 | Cultural information |
| PATCH | `/villages/{villageId}/culture/{cultureId}` | ADMIN, EDITOR | 200 | Update culture |
| GET/POST | `/villages/{villageId}/agriculture` | GET PUBLIC / POST ADMIN, EDITOR | 200 / 201 | Agricultural products |
| PATCH | `/villages/{villageId}/agriculture/{productId}` | ADMIN, EDITOR | 200 | Update agriculture |
| GET/POST | `/villages/{villageId}/facilities` | GET PUBLIC / POST ADMIN, EDITOR | 200 / 201 | Public facilities |
| PATCH | `/villages/{villageId}/facilities/{facilityId}` | ADMIN, EDITOR | 200 | Update facility |
| GET | `/villages/{villageId}/geocoding` | ADMIN, EDITOR | 200 | Nominatim geocoding suggestion |
| GET | `/health` | PUBLIC | 200 | Outside API prefix |

The API provides 33 documented operations.

No DELETE endpoints are implemented. Villages are archived instead of permanently removed.

## Village Visibility Rules

Public API access does not mean all village records are publicly visible.

Anonymous users and VIEWER accounts can read only:

- PUBLISHED villages.
- VERIFIED villages.

DRAFT and ARCHIVED villages are not exposed through public village queries.

Authenticated ADMIN, EDITOR, and VERIFIER users may access private village records.

The same visibility rules apply to village details and associated village information.

An unauthorized attempt to retrieve a private village may result in HTTP 404.

An invalid Authorization token returns HTTP 401 even on a normally public endpoint.

## Village Lifecycle

Qaryati supports four village statuses:

| Status | Meaning |
|---|---|
| DRAFT | New village awaiting publication |
| PUBLISHED | Publicly accessible village |
| VERIFIED | Verified and publicly accessible village |
| ARCHIVED | Retained but protected from ordinary modifications |

### Publish Village

`PATCH /api/v1/villages/{id}/publish`

Allowed roles: ADMIN, EDITOR.

- DRAFT becomes PUBLISHED.
- PUBLISHED remains PUBLISHED.
- VERIFIED returns HTTP 409.
- ARCHIVED returns HTTP 409.

Publishing an already published village is idempotent.

### Verify Village

`PATCH /api/v1/villages/{id}/verify`

Allowed roles: ADMIN, VERIFIER.

- A village can become VERIFIED.
- An already VERIFIED village remains unchanged.
- ARCHIVED villages cannot be verified.

### Archive Village

`PATCH /api/v1/villages/{id}/archive`

Allowed roles: ADMIN, EDITOR.

- Changes a village status to ARCHIVED.
- Repeated archive requests are idempotent.
- Archived villages are protected against ordinary updates.

These operations support controlled village lifecycle management and data integrity.

## Authentication (JWT)

### 1. Registration

Endpoint:

`POST /api/v1/auth/register`

A newly registered user automatically receives the VIEWER role.

A client cannot assign an elevated role during registration.

### 2. Login

Endpoint:

`POST /api/v1/auth/login`

Example successful response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<JWT>",
    "user": {
      "id": "...",
      "name": "...",
      "email": "...",
      "role": "EDITOR"
    }
  }
}
```

### 3. Protected Requests

Send the following HTTP header:

`Authorization: Bearer <JWT>`

### JWT Configuration

| Property | Implementation |
|---|---|
| Algorithm | HS256 |
| Secret | JWT_SECRET environment variable |
| Token lifetime | 1 hour |
| Refresh tokens | Not implemented |
| Password hashing | bcrypt, cost factor 12 |
| Password length | 8–72 characters |
| Authorization | Role-based access control |

The server retrieves the current user's role from the database.

Therefore, the authorization decision does not rely solely on the role stored inside the JWT.

### Roles and Permissions

| Role | Permissions |
|---|---|
| ADMIN | Full administrative capabilities |
| EDITOR | Create, update, publish, archive, and geocoding |
| VERIFIER | Verify villages and access authorized private records |
| VIEWER | Read publicly available information |

Protected request processing generally follows:

`Rate limiting → Authentication → Authorization → Validation → Service → Response`

## Response Format

The API uses structured JSON responses.

### Successful Response

```json
{
  "success": true,
  "message": "Landmark created successfully",
  "data": {}
}
```

The message field is present in many write responses, but not all.

Village creation and general village updates return the created or updated data without a success message.

### Error Response

```json
{
  "success": false,
  "message": "Village not found"
}
```

### Paginated Response

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "totalPages": 0
  }
}
```

Every HTTP response includes an `X-Request-ID` header for request tracing.

Unexpected server errors use a generic message to avoid exposing internal information.

## HTTP Status Codes

| Status | Description |
|---|---|
| 200 | Request completed successfully |
| 201 | Resource successfully created |
| 400 | Invalid request or validation failure |
| 401 | Missing or invalid authentication |
| 403 | Insufficient role permissions |
| 404 | Resource not found or not visible |
| 409 | Conflict with existing data or village status |
| 429 | Request rate limit exceeded |
| 500 | Internal server error |
| 502 | Invalid response from external geocoding provider |
| 503 | External provider unavailable |
| 504 | External provider timeout |

Examples of conflicts include:

- Duplicate user email.
- Duplicate population record for a given year and source.
- Attempting to create a second geography record for a village.
- Updating an archived village.
- Publishing a VERIFIED or ARCHIVED village.
- Verifying an ARCHIVED village.

## Request Validation

Zod is used to validate incoming requests.

Validation checks include:

- Required fields.
- Data types.
- Valid governorate values.
- Valid category and status values.
- Geographic coordinate ranges.
- Positive and nonnegative numeric values.
- Valid population years.
- Date formatting.
- Update-body requirements.

Example validation response:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "body.currentNameAr",
      "message": "Too small: expected string to have >=2 characters"
    }
  ]
}
```

### Important Validation Rules

- `POST /villages` strips unrecognized body fields.
- `PATCH /villages/{id}` rejects unknown fields.
- Sub-resource requests use strict validation.
- Partial update bodies must include at least one supported field.
- Latitude must be between -90 and 90.
- Longitude must be between -180 and 180.
- Population must be nonnegative.
- The population year must not exceed the current year.
- Geographic land area must be positive when supplied.
- Invalid page or limit strings may be replaced by pagination defaults.

Village listing uses a default page of 1 and a default limit of 10, with a maximum limit of 100.

## Database and Data Integrity

Qaryati uses PostgreSQL as its relational database.

Prisma ORM provides database access and schema modeling.

Important relationships include:

- Users and villages.
- Villages and alternative names.
- Villages and population records.
- Villages and geography.
- Villages and historical events.
- Villages and landmarks.
- Villages and agriculture.
- Villages and culture.
- Villages and public facilities.
- Users and audit logs.

### Consistency Rules

| Rule | Behavior |
|---|---|
| Village slug | Generated by server |
| Population uniqueness | One record per village, year, and source |
| Geography uniqueness | One geography record per village |
| Archived village | Ordinary update operations rejected |
| Important state changes | Audited |
| Population statistics | Uses raw SQL aggregation |

The AuditLog records important changes, including the actor, action, and relevant old/new data.

Database transactions are used to maintain consistency for state-changing operations.

Idempotent operations that do not change a record do not require a new audit entry.

## Data Provenance and Auditability

The platform supports source information for relevant historical and demographic records.

This enables village information to be associated with its documented origin.

Important modifications are captured through audit logging.

The system separates public data access from privileged data management and verification.

Conflicting population information can be retained as separate sourced records instead of silently replacing existing evidence.

## External API Integration

The platform integrates with OpenStreetMap Nominatim for geocoding suggestions.

Endpoint:

`GET /api/v1/villages/{villageId}/geocoding`

Allowed roles: ADMIN, EDITOR.

The provider returns suggested geographic coordinates based on village information.

The response is a suggestion and should be verified before being treated as authoritative village geography.

### Reliability Measures

- External provider abstraction.
- Timeout handling.
- Provider failure handling.
- Rate limiting.
- In-memory caching.
- No automatic retry for requests where retries could increase provider load.

### Geocoding Configuration

| Setting | Value |
|---|---|
| Provider | Nominatim |
| Timeout | 4 seconds |
| Cache duration | 24 hours |
| External request interval | Approximately 1.1 seconds |
| Retry behavior | No automatic retry |

Provider failures are converted into controlled API errors rather than crashing the application.

Map data attribution: © OpenStreetMap contributors.

## API Rate Limiting

| Scope | Limit |
|---|---|
| General `/api/v1/*` | 100 requests per 15 minutes per client |
| Authentication login | 5 requests per 15 minutes |
| Geocoding provider | Approximately one upstream request per 1.1 seconds per server process |

Login requests also count toward the general API rate limit.

The API returns HTTP 429 when the applicable limit is exceeded.

Rate-limit response headers provide information about client quotas.

## Security Considerations

The system includes several security and reliability mechanisms:

- JWT authentication.
- Role-based authorization.
- bcrypt password hashing.
- Helmet security headers.
- CORS origin restrictions.
- Request rate limiting.
- Input validation.
- Structured HTTP error responses.
- Request identifiers.
- Audit logging.
- Environment-based secret configuration.

Secrets must not be committed to the Git repository.

Environment-specific configuration is supplied through environment variables.

## Testing

The backend includes automated testing for core functionality.

### Unit and API Tests

Command:

`npm test`

Latest previously recorded result:

- Passed: 73
- Failed: 0

### Integration Tests

Command:

`npm run test:integration`

Latest verified result:

- Total tests: 12
- Passed: 12
- Failed: 0
- Skipped: 0

Integration tests cover:

- Health check.
- Unknown-route error handling.
- Registration validation.
- Default VIEWER registration.
- Duplicate registration handling.
- Successful and unsuccessful login.
- Anonymous village listings.
- Invalid token handling.
- Unauthorized village creation.
- VIEWER role restrictions.
- Missing village sub-resources.

These results describe the recorded test runs, not a guarantee that every possible request has been tested.

## Performance Testing

k6 is used for load testing and performance analysis.

The project includes read-heavy and write-oriented test scenarios.

Measured metrics include:

- Average response time.
- p95 response latency.
- Throughput.
- Error rate.
- Identified bottlenecks.

The performance report documents the observed performance limitation, the selected optimization, and the measured before/after results.

See:

[`../PERFORMANCE_REPORT.md`](../PERFORMANCE_REPORT.md)

## Deployment

The application and PostgreSQL can be started with Docker Compose.

Start services:

`docker compose up -d`

Check containers:

`docker compose ps`

Check application health:

`http://localhost:8000/health`

Expected health response:

```json
{
  "status": "ok",
  "version": "v1"
}
```

Stop services:

`docker compose down`

The API runs on port 8000 by default.

PostgreSQL is configured as a separate database service.

## Additional Documentation

- API specification: `docs/api/openapi.yaml`
- API design review: `docs/api/design-review.md`
- Architecture documentation: `docs/architecture/`
- Database ERD: `docs/architecture/database-erd.md`
- Deployment documentation: `docs/architecture/deployment.md`
- External API documentation: `docs/architecture/external-api.md`
- Performance report: `docs/PERFORMANCE_REPORT.md`
- Architecture Decision Records: `docs/adr/`

## Conclusion

Qaryati provides a versioned, resource-oriented backend API for structured Palestinian village information.

Its implementation emphasizes modularity, database consistency, access control, information provenance, external integration reliability, and software engineering quality.

The API documentation reflects the current village lifecycle, role-based visibility rules, and documented REST operations.

Potential enhancements include greater validation consistency, additional pagination support, and improved response uniformity.
