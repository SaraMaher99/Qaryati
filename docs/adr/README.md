# Architecture Decision Records

An ADR records one significant architectural decision: the context that forced it, the decision itself, the alternatives that were weighed, and the consequences the team accepted. An accepted ADR is not edited to change its meaning. A reversed decision is written as a new ADR that supersedes the old one.

| ID | Title | Status |
|----|-------|--------|
| [0001](0001-modular-monolith-layered-architecture.md) | Modular monolith with layered architecture | Accepted |
| [0002](0002-postgresql-prisma-orm.md) | PostgreSQL with Prisma ORM, raw SQL for aggregations | Accepted |
| [0003](0003-jwt-authentication-and-rbac.md) | JWT authentication and role-based access control | Accepted |
| [0004](0004-geocoding-provider-abstraction.md) | Geocoding behind a provider abstraction with cache, timeout and rate limit | Accepted |
| [0005](0005-provenance-and-audit-trail.md) | Provenance-first data model with audit trail and transactions | Accepted |

## Template

```markdown
# ADR-NNNN: Title

- Status: Proposed | Accepted | Superseded by ADR-XXXX
- Documented: YYYY-MM-DD

## Context
## Decision
## Alternatives considered
## Consequences
## Related
```

<!-- Note for the team: decisions and trade-offs come from docs/technology-stack.md and the code. Alternatives that were not recorded explicitly were reconstructed from the project constraints. Confirm them with the team before final submission, then delete this comment. -->
