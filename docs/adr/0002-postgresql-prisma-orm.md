# ADR-0002: PostgreSQL with Prisma ORM, raw SQL for aggregations

- Status: Accepted
- Documented: 2026-11-24

## Context

The data is structured and highly relational: a village owns names, population records, events, landmarks, facilities and more. Integrity matters. Population records must not be duplicated for the same village, year and source, and audited changes must succeed or fail together with the data they describe.

## Decision

- **Database:** PostgreSQL 15 (container `postgres:15`).
- **ORM:** Prisma 5 (`prisma-client-js`). The schema lives in `prisma/schema.prisma`, and a single client instance is exported from `src/config/prisma.js`.
- **Transactions:** Prisma interactive transactions for multi-step writes (read and validate, apply the change, write the audit record).
- **Raw SQL where it is the better tool:** population statistics per year (number of sources, minimum, maximum) use a parameterized `prisma.$queryRaw` aggregation, exposed at `GET /api/v1/villages/:villageId/population/statistics`.
- **Schema deployment:** `prisma db push` (the development Compose file runs it on start-up). The repository currently has no `prisma/migrations` folder.

## Alternatives considered

1. **Document database (for example MongoDB).** Flexible schema, but weaker support for foreign keys, unique constraints across fields and multi-document transactions, which this data model relies on.
2. **Plain SQL through `pg`.** Maximum control, but more boilerplate and no type-safe model layer. `pg` is still installed as the driver.
3. **Another Node ORM.** Prisma was preferred for its schema-first model, generated client and straightforward transaction API.

## Consequences

Positive
- Constraints (unique keys, foreign keys, cascades) are enforced by the database, not only by application code.
- Readable, type-safe CRUD; SQL aggregation stays fast and explicit.

Negative
- `db push` keeps no migration history. Schema changes cannot be reviewed or rolled back like code. Switching to `prisma migrate` is recommended before any real deployment.
- Some indexes in the schema duplicate unique constraints (`Village.slug`, `VillageGeography.villageId`), and B-tree indexes do not speed up substring (`contains`) searches. Both are tracked in the [ERD notes](../architecture/database-erd.md#design-notes-and-open-issues).
- Prisma ties the data layer to its client. Raw SQL fragments must stay parameterized.

## Related

- [Database ERD](../architecture/database-erd.md)
- `docs/technology-stack.md`, sections 2 to 4, 12 and 13
