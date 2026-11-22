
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
