# Data Quality, Provenance and Change History Policy

## 1. Source and Provenance

Population records must include a population value, reference year, and a non-empty source. Historical events support source information where available.

Missing information must not be invented or presented as a verified fact.

## 2. Conflicting Data

Population values from different sources may be stored as separate records, even when they refer to the same village and year.

The system does not automatically overwrite one source with another or assume that the newest value is correct.

Duplicate records for the same village, year, and source are rejected with HTTP 409 Conflict.

Conflicting information should be reviewed by an authorized ADMIN or VERIFIER before being treated as trusted.

## 3. Incomplete Data

Population, year, and source are mandatory for population records.

Optional information, such as reference date and notes, may be omitted when unavailable.

Incomplete historical information should be clearly distinguished from confirmed information.

## 4. Authorization

- ADMIN and EDITOR can create and update village, population, and historical information.
- ADMIN and VERIFIER can verify villages.
- Public users can read available information.
- Physical deletion is not provided by the current Population and History APIs.
- Village archival is used instead of deleting village records.

Verification currently applies to the village, not independently to each population record.

## 5. Audit Trail

Important create and update operations are recorded in AuditLog.

Audit records contain the action, affected entity, user ID, and relevant old/new data snapshots.

The database records the time of each audit event.

## 6. Data Integrity

Population modifications are performed within database transactions together with their audit records.

Population records cannot be created or updated for archived villages.

Corrections to existing records must remain traceable through the audit history.