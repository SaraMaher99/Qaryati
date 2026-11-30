# Qaryati Documentation

Index of all project documentation. Start with the [architecture overview](architecture/overview.md).

## Architecture

| Document | Content |
|---|---|
| [Overview](architecture/overview.md) | Architecture diagrams, request lifecycle, cross-cutting concerns |
| [Modules, boundaries and dependencies](architecture/modules.md) | Layers, module catalog, boundary rules, dependency tables |
| [Database ERD](architecture/database-erd.md) | Entity-relationship diagram, constraints, indexes, open issues |
| [External API design](architecture/external-api.md) | REST conventions, endpoint catalog, Nominatim integration |
| [OpenAPI specification](architecture/openapi.yaml) | Machine-readable API description (open it in Swagger Editor) |
| [Security](architecture/security.md) | Authentication, authorization, threats, known gaps |
| [Deployment](architecture/deployment.md) | Development and production-like deployment, operations, troubleshooting |
| [Performance results](architecture/performance.md) | Test setup and final measurements |

## Architecture Decision Records

See the [ADR index](adr/README.md).

1. [Modular monolith with layered architecture](adr/0001-modular-monolith-layered-architecture.md)
2. [PostgreSQL with Prisma ORM](adr/0002-postgresql-prisma-orm.md)
3. [JWT authentication and RBAC](adr/0003-jwt-authentication-and-rbac.md)
4. [Geocoding provider abstraction](adr/0004-geocoding-provider-abstraction.md)
5. [Provenance and audit trail](adr/0005-provenance-and-audit-trail.md)
6. [In-memory cache for village list and search](adr/0006-village-list-cache.md)

## Engineering notes and policies

| Document | Content |
|---|---|
| [Technology stack and engineering decisions](technology-stack.md) | Stack, architecture style, DTOs, transactions, indexing, caching, logging, environments, testing, security configuration |
| [Data quality, provenance and change history](data-quality-policy.md) | Source rules, conflicting data, authorization, audit trail |

## Other links

- Project README: [../README.md](../README.md)
- Repository: https://github.com/SaraMaher99/Qaryati
