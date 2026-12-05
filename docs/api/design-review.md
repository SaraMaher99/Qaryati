
# REST API Design Review

Project: Qaryati – Palestinian Villages Knowledge Platform

Scope: REST API endpoints under `/api/v1`, reviewed against the current implementation on the main branch (including Pull Request #16).

## 1. Overview

Qaryati follows a resource-oriented REST API design using Express.js, PostgreSQL, and Prisma ORM.

The API provides village identity, geography, population history, historical events, landmarks, culture, agriculture, public facilities, authentication, and geocoding functionality.

All application resources are exposed through versioned `/api/v1` endpoints.

## 2. Strengths

- Clear resource hierarchy using `/villages/{villageId}/...`.
- Consistent HTTP methods and status codes.
- Structured JSON success and error responses.
- Request validation using Zod.
- Authentication with JWT and role-based authorization.
- Audit logging for important write operations.
- Public village visibility restrictions.
- Protection against modifying archived villages.
- Pagination, filtering, sorting, and searching for village listings.
- External geocoding integration with caching, rate limiting, and timeout handling.
- Request tracing using `X-Request-ID`.
- Database transactions for important operations.
- Docker-based application deployment.

## 3. Resolved Design Findings

### Finding 1: Public Visibility of Private Villages

Severity: High

Status: RESOLVED

Previously, public endpoints could expose villages in DRAFT or ARCHIVED status.

The current implementation restricts anonymous users and VIEWER accounts to villages with PUBLISHED or VERIFIED status.

ADMIN, EDITOR, and VERIFIER users can access private village records.

The list endpoint applies role-aware status filtering, and the village-details endpoint returns 404 for villages that the requester is not authorized to view.

This improves data quality and prevents unreviewed information from being exposed publicly.

### Finding 2: Modification of Archived Villages

Severity: Medium

Status: RESOLVED

Previously, the main village update endpoint allowed modification of archived villages.

The current implementation rejects updates to archived villages with HTTP 409 Conflict.

Archived villages are therefore protected against ordinary write operations.

### Finding 3: Unused Geography TypeScript File

Severity: Low

Status: RESOLVED

The previously identified unused `geography.schema.ts` file is no longer present in the current project structure.

## 4. Remaining Design Considerations

The following items are documented engineering limitations or possible future improvements. They do not prevent the core API from operating.

| ID | Severity | Finding | Recommendation |
|---|---|---|---|
| 3 | Medium | Village create/update responses omit `message`, unlike most other write endpoints. | Standardize success response messages. |
| 4 | Medium | Sub-resource collection GET endpoints return arrays without pagination. | Consider pagination for large datasets. |
| 5 | Medium | Validation strictness differs between village creation and other operations. | Standardize strict validation and field constraints. |
| 6 | Medium | Some coordinates and geographic attributes exist in both Village and VillageGeography. | Document the authoritative source and synchronization rules. |
| 7 | Medium | Invalid page/limit strings may fall back to default pagination values. | Return explicit validation errors for invalid pagination input. |
| 8 | Low | Village routes use `id`, while sub-resource routes use `villageId`. | Consider consistent parameter naming. |
| 9 | Low | Missing geography information returns `data: null`, while collection endpoints return empty arrays. | Keep this behavior documented. |
| 10 | Low | Some 404 messages do not distinguish a missing village from a missing child resource. | Improve error-message specificity. |
| 11 | Low | Malformed JSON may expose parser-generated error messages. | Return a standardized `Invalid JSON body` message. |
| 12 | Low | Archive, verify, and publish are action-oriented paths. | Retain them as documented state transitions. |
| 13 | Low | There are no DELETE endpoints or public audit-log/role-management endpoints. | Document these as scope and authorization decisions. |
| 14 | Low | Some category fields accept free text rather than predefined enums. | Consider controlled values for improved consistency. |
| 16 | Low | Population and history year limits are calculated when their validation modules load. | Evaluate the current year dynamically for long-running deployments. |
| 17 | Low | Successful logins also count toward the login rate limit. | Consider excluding successful logins where appropriate. |

## 5. Village Lifecycle

Villages use the following statuses:

- DRAFT: Newly created village awaiting publication.
- PUBLISHED: Village available through public read endpoints.
- VERIFIED: Village with verified information, publicly accessible.
- ARCHIVED: Village preserved for historical records and protected from ordinary updates.

The API supports dedicated state-transition endpoints:

- PATCH `/villages/{id}/publish`
- PATCH `/villages/{id}/verify`
- PATCH `/villages/{id}/archive`

Publishing requires ADMIN or EDITOR.

Verification requires ADMIN or VERIFIER.

Archiving requires ADMIN or EDITOR.

Publishing an already published village is idempotent.

Conflicting status transitions return HTTP 409.

## 6. API Documentation Consistency

The primary API specification is maintained in:

`docs/api/openapi.yaml`

The specification should accurately describe:

- Authentication and authorization requirements.
- Endpoint paths and HTTP methods.
- Request and response schemas.
- Village visibility rules.
- Village lifecycle transitions.
- Validation and error responses.

The Publish endpoint must be represented as an independent API path in the OpenAPI `paths` section.

Any additional OpenAPI copies and endpoint-summary documents should be synchronized with the current implementation.

## 7. Security and Reliability

The implementation includes:

- JWT authentication.
- Role-based access control.
- Password hashing.
- API and login rate limiting.
- CORS configuration.
- HTTP security headers.
- Structured request logging.
- Request identifiers for tracing.
- Controlled error responses.
- Database transactions and audit records.

External geocoding requests are handled through a separate integration module.

The integration includes timeout handling, caching, provider-error handling, and rate limiting.

## 8. Engineering Trade-offs

The API prioritizes maintainability, security, modularity, and data integrity.

State-transition endpoints were selected to make important village lifecycle operations explicit.

Archived records are retained instead of permanently deleted, preserving historical information and supporting accountability.

Some list endpoints remain unpaginated because they represent village-specific supporting data rather than the primary searchable village collection.

Further improvements may include standardized pagination, stricter validation, and more consistent response messages.

## 9. Conclusion

The current Qaryati REST API demonstrates a structured, modular, and secure backend implementation.

The two most significant findings from the initial review—public exposure of private village records and modification of archived villages—have been addressed.

Remaining findings are documented for future improvement.

The review demonstrates an iterative software engineering process in which design weaknesses are identified, prioritized, corrected, and documented.
