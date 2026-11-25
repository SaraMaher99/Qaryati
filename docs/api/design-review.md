# REST API Design Review

Scope: all routes under `/api/v1` as of branch `docs/api-documentation` (reviewed from the source, not from a running server).

## What is consistent and good

- **Resource hierarchy:** child collections hang off `/villages/{villageId}/…` with plural nouns; the same GET/POST/PATCH shape is used by six sub-resources.
- **Uniform envelope:** `{ success, message?, data }` / `{ success:false, message, errors? }` everywhere, including 404, 429 and unknown routes.
- **Correct verbs and codes:** 201 on create, 200 on update, 401 vs 403 separated, 409 for state conflicts, 429 for throttling, 502/503/504 for the upstream geocoder.
- **Flexible identifiers:** `id` or `slug` accepted everywhere.
- **Safe errors:** 5xx never leaks internals; validation errors are field-level.
- **Versioned prefix, audit trail, idempotent archive/verify, strict PATCH bodies.**

## Findings

Severity: **High** = can expose data or break clients, **Medium** = inconsistency a client will trip on, **Low** = polish.

| # | Sev. | Finding | Where | Suggested fix |
|---|---|---|---|---|
| 1 | High | `GET /villages` and `GET /villages/{id}` are public and return **all statuses**, including `DRAFT` and `ARCHIVED`. The `status` filter can't even select `ARCHIVED`. Unreviewed data is visible to anonymous users. | `village.service.js`, `village.validation.js` | Default public listing to `PUBLISHED`/`VERIFIED`; show DRAFT/ARCHIVED only to authenticated EDITOR/ADMIN; 404 for hidden ones on `GET /{id}`. |
| 2 | Medium | `PATCH /villages/{id}` is **allowed on ARCHIVED villages**, while every sub-resource write returns 409 for archived villages. | `village.service.js#updateVillage` | Return 409 `Cannot modify an archived village`. |
| 3 | Medium | `message` is missing on village create/update (present on every sub-resource write, archive and verify). | `village.controller.js` | Add `message` or drop it everywhere. |
| 4 | Medium | Only `/villages` is paginated. The six sub-resource lists and population statistics return unbounded arrays, with a different shape from the paginated list (`data` array + `pagination`). | all `get*` services | Reuse `getPagination`/`paginatedResponse` for sub-resource lists. |
| 5 | Medium | **Validation strictness differs:** `POST /villages` strips unknown fields silently, all others return 400. Village `latitude`, `longitude`, `elevation`, `landArea` have no range checks, while Geography/Landmark do. `currentNameEn`, `meaningOrigin`, etc. accept empty strings. | `village.validation.js` | Add `.strict()` and the same range rules; share a coordinates schema. |
| 6 | Medium | **Coordinates exist twice:** `Village.latitude/longitude/elevation/landArea` and `VillageGeography`. Clients can't know which is authoritative; the two can diverge. | `schema.prisma` | Pick one source of truth, or document that Village holds the headline value. |
| 7 | Medium | Query params `page`/`limit` are `z.string()` and silently coerced; `page=abc` returns page 1 with 200. | `village.validation.js`, `pagination.js` | Use `z.coerce.number().int().min(1)` and return 400 for invalid values. |
| 8 | Low | Path parameter names differ (`:id` for villages, `:villageId` for children). No validation of id format, so junk ids reach the DB (still correctly 404). | routes | Use `{villageId}` everywhere; optionally validate cuid/slug. |
| 9 | Low | Empty-state handling differs: lists return `[]`, but `GET …/geography` returns **200 with `data: null`**; `GET …/geocoding` returns 200 with `location: null`. | geography/geocoding | Acceptable, but document it (done in the spec) or use 404 for a missing singleton. |
| 10 | Low | 404 messages vary (`Village not found`, `Village or landmark not found`, `Village or geography record not found`) and don't say *which* is missing. | controllers | Distinguish `Village not found` from `Landmark not found`. |
| 11 | Low | Malformed JSON in the request body returns 400 with the raw parser message (e.g. `Unexpected token } in JSON …`). | `index.js` error handler | Map body-parser errors to `Invalid JSON body`. |
| 12 | Low | `archive` / `verify` are verbs in the URL. Reasonable as state-transition actions, but a different style from the rest. | village routes | Keep, but document; or `PATCH /villages/{id}` with `{status}` and role rules. |
| 13 | Low | No `DELETE` endpoints, and no endpoint to read the audit log or promote a user's role. `AuditLog.action` comment mentions `DELETE`. | n/a | Intentional? State it; add an admin user-role endpoint, otherwise roles can only change by DB edit. |
| 14 | Low | `CulturalCharacteristic.category` and `AgriculturalProduct.category` are free text (comments in the schema suggest fixed sets); landmark/facility types are enums. | validation | Use enums or document the expected values. |
| 15 | Low | `geography.schema.ts` is a leftover TypeScript file, unused and out of date (missing `locationDescriptionEn`). | `src/modules/geography/` | Delete it. |
| 16 | Low | Population `year` upper bound is computed once at **process start** (`new Date().getFullYear()` at module load), so a long-running server keeps the old year after New Year. Same in history `eventYear`. | validation files | Compute inside a `refine`. |
| 17 | Low | Login is limited to 5/15 min per client, but the limiter also counts successful logins and shared IPs (e.g. a university network) share one bucket. | `rateLimit.js` | Consider `skipSuccessfulRequests: true`. |

## Suggested order of fixes

1. #1 (data visibility) and #2 (archived consistency).
2. #5 and #7 (validation consistency; small, test-friendly).
3. #3, #4, #10 (response consistency).
4. The rest as polish before the final submission.

The OpenAPI spec documents the **current** behaviour (including the issues above, marked in the descriptions), so it will need small edits once any of these are fixed.