# ADR-0003: JWT authentication and role-based access control

- Status: Accepted
- Documented: 2026-11-24

## Context

Anyone can read village information, but only trusted people may create, change or verify it. Editors, verifiers and administrators need different permissions. The API is consumed by a separate client, so it should stay stateless.

## Decision

- **Authentication:** JSON Web Tokens signed with HS256. Verification pins the algorithm (`algorithms: ['HS256']`). Tokens expire after one hour. The signing secret comes from `JWT_SECRET`.
- **Password storage:** `bcryptjs` with 12 salt rounds. Plaintext passwords are never stored or logged.
- **Per-request user lookup:** the `authenticate` middleware verifies the token, then loads `id`, `name`, `email` and `role` from the database and attaches them to `req.user`. A deleted user or a changed role takes effect on the next request.
- **Authorization:** `authorize(...roles)` middleware on each protected route. Four roles exist: `ADMIN`, `EDITOR`, `VERIFIER`, `VIEWER`.
- **Permissions:** ADMIN and EDITOR create and update village, population and history data. ADMIN and VERIFIER verify villages. Reading is public.
- **Brute-force protection:** a general limit of 100 requests per IP per 15 minutes, and a stricter limit of 5 login requests per IP per 15 minutes.

## Alternatives considered

1. **Server-side sessions.** Easy revocation, but needs a session store and sticky or shared state across instances.
2. **External identity provider (OAuth 2 / OIDC).** Best long-term, but needs extra infrastructure that this project does not warrant.
3. **Role inside the token only (no DB lookup).** Saves one query per request, but a demoted or removed user keeps their access until the token expires.

## Consequences

Positive
- Stateless API that is easy to test (the auth middleware and auth service have unit tests).
- Role changes apply immediately because the role is read from the database.

Negative
- One extra database query on every authenticated request.
- No refresh tokens and no revocation list: a stolen token is valid for up to one hour.
- HS256 uses a shared secret, so its strength is the operator's responsibility and there is no rotation procedure yet.
- Rate limits are stored in memory and are not shared across instances.

## Related

- [Security](../architecture/security.md)
- `docs/data-quality-policy.md`, section 4
- `docs/technology-stack.md`, sections 5 and 18
