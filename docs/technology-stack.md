
# Technology Stack and Architecture Decisions

## 1. Backend: Node.js and Express

Qaryati uses Node.js and Express to build RESTful APIs.

Node.js supports asynchronous I/O, which is useful for handling database operations and external API requests.

Express provides a lightweight framework with routing and middleware support, allowing the system to separate authentication, validation, controllers, and business logic.

## 2. Database: PostgreSQL

PostgreSQL was selected because Qaryati stores structured and related data, including villages, population records, historical events, and public facilities.

A relational database supports data integrity through foreign keys, unique constraints, and transactions.

## 3. ORM: Prisma

Prisma simplifies database access through type-safe queries, model relationships, and schema management.

It is used for CRUD operations and transactions, including recording important modifications in AuditLog.

## 4. Raw SQL

Prisma also supports executing parameterized raw SQL queries.

Qaryati uses Prisma $queryRaw to calculate population statistics grouped by year, including:

- Number of sources
- Minimum population
- Maximum population

Raw SQL is useful here because SQL aggregation functions provide a direct and efficient way to calculate these statistics.

Endpoint:
GET /api/v1/villages/:villageId/population/statistics

## 5. Authentication and Authorization

JWT is used for authentication, bcryptjs for password hashing, and role-based access control for authorization.

Roles include ADMIN, EDITOR, VERIFIER, and VIEWER.

## 6. Input Validation

Zod validates incoming request data before it reaches the business logic.

This helps reject invalid input and maintain data integrity.

## 7. API Versioning

REST endpoints use the /api/v1 prefix to support future API evolution without immediately breaking existing clients.

## 8. Docker

Docker Compose runs the Node.js API and PostgreSQL database in separate containers.

This provides a consistent development environment and simplifies project setup.

## 9. External API Integration

Qaryati integrates with Nominatim (OpenStreetMap) to suggest village geographic coordinates.

The integration includes caching, timeout handling, rate limiting, and error handling.

Further details are documented in README.md.


## 10. Architecture Style and Module Boundaries

### Selected Architecture

Qaryati follows a Modular Monolith architecture combined with a Layered Architecture.

The system is deployed as a single Node.js backend application, while its functionality is organized into independent feature-based modules.

### Module Responsibilities

- Routes: Define REST endpoints and apply middleware.
- Controllers: Handle HTTP requests and responses.
- Services: Implement business logic and database operations.
- Validation: Validate incoming data using Zod.
- Middlewares: Provide shared authentication, authorization, and validation.
- Integrations: Isolate communication with external services.
- Config: Manage shared database configuration.
- Utils: Provide reusable helper functions.

### Dependency Direction

The intended request flow is:

Client -> Routes -> Controller -> Service -> Prisma ORM -> PostgreSQL

Requests are validated and authorized through middleware before reaching protected business operations.

External geocoding functionality is isolated behind a provider abstraction to reduce coupling with Nominatim.

### Architectural Alternatives

1. Simple Monolithic Architecture:
   Easier to start with, but without clear module boundaries it can become difficult to maintain as the codebase grows.

2. Microservices Architecture:
   Supports independent service deployment and scaling, but introduces additional networking, monitoring, deployment, and data consistency complexity.

3. Modular Monolith with Layered Architecture:
   Provides clear separation of responsibilities and feature-based organization while keeping deployment and development manageable.

### Justification and Trade-offs

The Modular Monolith was selected because Qaryati is a university backend project with multiple related domain features and a relatively small development team.

Advantages:
- Better maintainability through feature-based modules.
- Improved testability through separated services.
- Reusable middleware for consistent security controls.
- Simpler deployment using Docker Compose.
- Lower operational complexity than microservices.

Trade-offs:
- The backend is deployed as one application.
- Individual modules cannot be deployed or scaled independently.
- Module boundaries must be maintained to prevent excessive coupling.

This architecture provides an appropriate balance between maintainability, testability, development efficiency, and operational simplicity for Qaryati.


## 11. DTO Organization, Mapping, Validation and Error Responses

### Request DTO Strategy

Qaryati uses Zod validation schemas as request data contracts instead of creating separate DTO classes.

Each feature module defines its own validation schemas for incoming request data.

The shared validation middleware validates request bodies, query parameters, and route parameters before executing controller logic.

Validated data is stored in res.locals.validated and passed to the service layer.

### Mapping Strategy

Controllers transfer validated data to services, while services handle business logic and database operations through Prisma.

For authentication, Prisma select is used to return only permitted user fields.

Sensitive information such as password hashes is excluded from API responses.

### Response Design

API controllers return JSON responses containing a success indicator and the requested data.

Pagination responses include information needed to navigate result pages.

Authentication responses contain only the required user information and JWT token.

### Validation and Error Handling

Zod rejects invalid request data with HTTP 400 and field-level error messages.

A global Express error handler processes application errors and returns structured JSON responses.

Internal server errors return a generic message instead of exposing implementation details.

Common HTTP status codes include:
- 200: Successful request
- 201: Resource created
- 400: Invalid input
- 401: Authentication required or invalid credentials
- 403: Insufficient permissions
- 404: Resource not found
- 409: Conflict
- 500: Internal server error

### Design Justification

Using Zod schemas as request contracts reduces boilerplate while maintaining validation boundaries.

Separating validation, controllers, and services improves maintainability and testability.

Explicitly selecting safe user fields prevents sensitive authentication data from being exposed.

Centralized error handling provides more consistent API behavior.

## 12. Transaction Boundaries and Consistency Rules

### Transaction Strategy

Qaryati uses Prisma interactive transactions for multi-step database operations that require atomicity.

Important create, update, archive, and verification operations are designed to keep domain changes and their corresponding audit records consistent.

### Transaction Boundaries

For audited modifications, the transaction includes:

1. Retrieving and validating the target record.
2. Checking business rules and record status.
3. Creating or updating the domain record.
4. Creating the corresponding AuditLog entry.

If a database operation fails, the transaction is rolled back to prevent partial changes.

### Consistency Rules

- Archived villages cannot be modified.
- Population records require source information.
- Population records with the same village, year, and source cannot be duplicated.
- Different population sources may report different values for the same year.
- Important changes are associated with the authenticated user's ID.
- Audit entries preserve previous and updated data when applicable.

### Design Justification

Transactions protect data integrity by ensuring that related database operations succeed or fail together.

Prisma transactions were selected because they integrate directly with the project's ORM and PostgreSQL database.

External API calls are kept outside database transactions to avoid holding transactions open during network delays.

### Trade-offs

Transactions improve consistency but may increase database locking and resource usage.

Therefore, transaction boundaries should remain focused on related database operations rather than long-running external requests.

## 13. Database Indexing Strategy and Query Optimization

### Indexing Strategy

Qaryati uses PostgreSQL indexes defined through Prisma schema.

Indexes are selected based on frequent lookups, filtering, relationships, and data integrity requirements.

### Existing Indexes

- User.email: Unique constraint for user identification.
- Village.slug: Unique lookup for village URLs.
- Village.governorate and status: Support village filtering.
- Village.currentNameAr and currentNameEn: Indexes on village names.
- PopulationRecord: Composite unique constraint on villageId, year, and source.
- HistoricalEvent: Indexes on villageId and eventYear.
- Related modules: Indexes on villageId for retrieving village-specific information.
- AuditLog: Indexes on entityType/entityId, userId, and timestamp.
- VillageGeography: Indexes for geographic coordinates.

### Query Optimization Strategy

Qaryati applies pagination to village listings to avoid returning all records in one request.

Prisma queries support filtering and sorting for village retrieval.

Population statistics use parameterized raw SQL aggregation through Prisma $queryRaw.

Database constraints prevent duplicate records and preserve data consistency.

### Performance Considerations

Indexes can improve read performance but consume storage and add overhead to insert and update operations.

Some indexes may be redundant when a unique constraint already provides an index.

Standard B-tree indexes do not necessarily optimize substring searches using contains.

Index effectiveness should be evaluated using representative queries, database statistics, and PostgreSQL EXPLAIN ANALYZE before further optimization.

### Design Justification

The selected indexing strategy prioritizes common lookup and filtering operations.

The system avoids adding indexes without a clear query requirement.

Further optimization will be based on measured performance rather than assumptions.

## 14. Caching Strategy

### Selected Caching Approach

Qaryati uses an in-memory cache implemented with a JavaScript Map for external geocoding results.

The caching logic is isolated inside the Nominatim provider.

### Cache Configuration

- Cache duration (TTL): 24 hours.
- Maximum cache size: 500 entries.
- Cache key: Trimmed, lowercase village name.
- Cached values: Geocoding results, including null results when no matching settlement is found.

Cached entries are returned before making a new external API request.

When the cache reaches its size limit, the oldest inserted entry is removed before adding a new entry.

### What Should Be Cached?

External geocoding results are cached because:

- Village locations do not change frequently.
- Repeated external requests increase latency.
- Caching reduces dependency on Nominatim.
- Fewer external requests help respect provider rate limits.

### What Should Not Be Cached?

- Passwords and password hashes.
- Authentication tokens.
- Sensitive user information.
- Audit logs requiring accurate and current records.
- Frequently modified village data without a cache invalidation mechanism.

These records are not cached by the current geocoding caching implementation.

### Cache Expiration and Limitations

Cached geocoding results expire after 24 hours.

The cache is stored in application memory and is cleared when the application restarts.

The cache is not shared between multiple application instances.

Expired entries are ignored when accessed, and the current implementation does not perform periodic background cleanup.

### Design Justification

In-memory caching was selected because Qaryati has a relatively small development scope and does not currently require distributed caching infrastructure.

Redis was considered as a possible alternative for future scaling, but adding it now would increase operational complexity.

### Trade-offs

Advantages:
- Simple implementation.
- Fast access to cached results.
- Reduced external API calls.
- No additional caching infrastructure.

Limitations:
- Cache data is lost on restart.
- Cache entries are not shared across instances.
- Cached information may become outdated before expiration.

The selected caching strategy balances simplicity, performance, and maintainability.


## 15. Logging Structure, Log Levels and Request Tracing

### Logging Strategy

Qaryati uses Morgan for HTTP request logging and Node.js console logging for application startup and server errors.

Logs are written to standard output so they can be viewed through Docker Compose.

### Log Levels

HTTP log levels are determined by the response status code:

- INFO: Successful requests (2xx and 3xx).
- WARN: Client errors (4xx).
- ERROR: Server errors (5xx).

### Request Tracing

Each incoming HTTP request receives a unique identifier generated using Node.js crypto.randomUUID().

The identifier is stored in req.requestId and returned through the X-Request-ID response header.

Request logs include:
- Log level
- Request ID
- HTTP method
- Request path
- Response status
- Response duration

This allows developers to associate a request with its corresponding log entries.

### Sensitive Data Protection

Application logs do not intentionally include:
- Passwords or password hashes
- JWT tokens
- Authorization headers
- Request bodies
- Query parameter values

For server errors, the error type and request ID are logged without exposing sensitive error details to API clients.

### Audit Logging vs Application Logging

Application logs are used to diagnose HTTP requests and operational failures.

AuditLog records are stored separately in PostgreSQL to track important data changes, including the acting user and previous and updated values.

### Design Justification

Morgan was selected because it integrates directly with Express and supports custom log formats.

UUID-based request identifiers improve troubleshooting.

Logging to standard output simplifies monitoring through Docker without requiring additional infrastructure.

### Trade-offs

- Logs are currently written to container output rather than a centralized logging platform.
- Request IDs identify individual HTTP requests but do not currently provide distributed tracing across services.
- Log retention depends on the deployment environment and Docker logging configuration.

This approach provides practical request tracing and structured log information while keeping implementation complexity low.

## 16. Environment and Configuration Organization

### Development Environment
The development environment uses Docker Compose with Node.js 20 and PostgreSQL 15.

The API runs on port 8000 using nodemon for automatic restarts during development. Prisma Client is generated and the database schema is synchronized during startup.

### Testing Environment
Automated tests use Node.js built-in test runner.

Tests can be executed using:

docker compose exec api sh -c "node --test tests/*.test.js"

The testing strategy includes unit and integration tests. Test-data isolation and mocking decisions are documented separately in the Testing Strategy section.

### Production-like Environment
A separate Docker Compose configuration is provided in docker-compose.prod.yml.

The application is built using Dockerfile and runs with npm start instead of nodemon.

The API is exposed on port 8001, and PostgreSQL uses a separate persistent Docker volume.

A database health check ensures PostgreSQL is ready before the API starts.

The database schema is initialized using Prisma before the application is used.

This environment is intended for production-like verification, not as a fully secured public production deployment.

### Configuration and Secret Management
Environment variables are used for DATABASE_URL, POSTGRES_PASSWORD, JWT_SECRET, and external API configuration.

The .env file is excluded from Git, while .env.example provides placeholder configuration.

The .dockerignore file prevents local secrets and unnecessary development files from entering the Docker build context.

### Engineering Decisions and Trade-offs
Docker Compose was selected for reproducible execution and consistent service configuration.

Separate Compose files preserve the fast development workflow while allowing production-like execution without nodemon.

The production-like environment uses a separate database volume to prevent accidental modification of development data.

A limitation is that both environments currently load configuration from the same .env file. A real production deployment should use separately managed secrets and stricter operational security.



## 17. Testing Structure and Strategy

### Testing Framework and Organization

Qaryati uses the built-in Node.js test runner and
node:assert/strict.

Automated test files are organized inside the tests/
directory and grouped by the functionality they verify.

The existing tests cover authentication, village management,
population conflicts, and geocoding behavior.

### Unit Testing

Unit tests verify individual service functions independently
from external infrastructure.

For example, auth.service.test.js tests login behavior using
a mocked Prisma client instead of a real database.

This makes the tests faster and more predictable.

### Route-Level Integration Testing

Route-level integration tests exercise Express routes,
middleware, authentication, authorization, and validation.

For example, village.routes.test.js sends real HTTP requests
to a temporary Express server while mocking the controller
and Prisma dependencies.

These tests verify the interaction between routing components,
but they are not full database integration tests.

### Test Data Strategy

Tests use predefined fake users, village records, and
credentials.

Different user roles, including ADMIN, EDITOR, VERIFIER,
and VIEWER, are represented in test data.

Tests must not depend on production data or real user
credentials.

Database integration tests should use a separate test database,
with controlled setup and cleanup to prevent data contamination.

### Mocking Decisions

Prisma is mocked in unit tests when database behavior is not
the focus of the test.

Controllers can be mocked in route-level tests to isolate
routing, authentication, and validation behavior.

External geocoding requests should be mocked when testing
failure handling, timeouts, and rate limits.

Mocking improves test reliability but does not replace
integration testing with real infrastructure.

### Unit and Integration Test Trade-offs

Unit tests are fast, isolated, and useful for checking
business rules.

Integration tests verify interactions between components
and detect configuration or wiring problems.

A balanced testing strategy uses both approaches rather
than relying exclusively on one.

### Running Automated Tests

docker compose exec api sh -c "node --test tests/*.test.js"

A previous automated test run completed with 55 passing tests
and zero failures.

The remaining testing improvements include additional
module coverage and database integration verification.

## 18. Security Configuration and Engineering Decisions

### Password Handling
User passwords are hashed using bcrypt with 12 salt rounds.
Plaintext passwords are not stored in the database.
Login uses bcrypt.compare() for password verification.

### Authentication and Authorization
Qaryati uses JWT-based authentication.
Tokens expire after one hour.
Protected endpoints use authentication and role-based
authorization middleware.

### CORS Configuration
Allowed browser origins are configured through the
CORS_ORIGINS environment variable.

Requests from unapproved browser origins are rejected.
Requests without an Origin header are allowed, but
protected resources still require authentication.

### API Rate Limiting
The general API limit is 100 requests per IP
within 15 minutes.

The login endpoint has an additional limit of
5 requests per IP within 15 minutes.

Exceeding a limit returns HTTP 429.

Rate limiting was verified through HTTP response headers
and repeated login requests.

### Secret Management
Database passwords and JWT secrets are configured
through environment variables.

The .env file is excluded from Git.
The .env.example file contains placeholder values.

Secrets must not be committed or printed in logs.

### Trade-offs and Limitations
The current rate limiter uses in-memory storage,
which is suitable for local development but does not
coordinate limits across multiple API instances.

Production deployment requires secure HTTPS configuration,
careful proxy settings, and stronger secret management.

Dependency security warnings must be reviewed before release.
