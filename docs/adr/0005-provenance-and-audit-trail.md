# ADR-0005: Provenance-first data model with audit trail and transactions

- Status: Accepted
- Documented: 2026-11-24

## Context

Qaryati is a knowledge platform. Different sources report different population figures for the same village and year, and the project supervisor requires that every population figure names its source. Readers must be able to see where a fact came from and who changed it.

## Decision

- **Source is mandatory** for population records (`PopulationRecord.source` is a required text column). Historical events and other entities carry an optional source.
- **Conflicts are stored, not resolved.** The unique key is `(villageId, year, source)`. The same village and year may have several records from different sources. The system never overwrites one source with another or assumes the newest value is correct. A duplicate triple is rejected with HTTP 409.
- **Audit log.** Important create, update, archive and verify operations write an `AuditLog` row with `entityType`, `entityId`, `action`, `userId`, and JSON snapshots `oldData` and `newData`. The database stamps the time.
- **Transactions.** The domain change and its audit record are written in one Prisma interactive transaction (read and validate, apply the business rule, write the record, write the audit entry). A failure rolls everything back.
- **No physical deletes** in the population and history APIs. Villages are archived, and an archived village cannot be modified.
- **Verification** is performed by ADMIN or VERIFIER and currently applies to the village as a whole.
- **External calls stay outside transactions**, so a slow provider never keeps a database transaction open.

## Alternatives considered

1. **Keep one current value per village and year.** Simple, but it discards provenance and hides disagreement between sources.
2. **Versioned rows or temporal tables.** Full history inside each table, but heavier queries and a more complex schema.
3. **Database triggers for auditing.** Cannot know the authenticated application user without extra plumbing.

## Consequences

Positive
- Every figure is traceable to a source and every important change to a user.
- Atomic writes: no domain change without its audit entry.

Negative
- `AuditLog` is polymorphic (`entityType` plus `entityId`), so the database cannot enforce a foreign key from it to the audited row.
- JSON snapshots grow over time and have no retention policy yet.
- Verification is per village, not per population record, so one disputed figure cannot be marked on its own.
- Transactions add some locking and resource overhead, so they are kept short and focused on database work.

## Related

- [Database ERD](../architecture/database-erd.md)
- `docs/data-quality-policy.md`
- `docs/technology-stack.md`, section 12
