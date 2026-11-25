# ADR-0001: Modular monolith with layered architecture

- Status: Accepted
- Documented: 2026-11-24

## Context

Qaryati covers several related domains: villages, alternative names, population history, historical events, landmarks, culture, agriculture, facilities and geography. They share one database and one authentication model. The team is small, the project is a university backend, and it has to be easy to run and demonstrate (Docker Compose on a laptop).

## Decision

Build a single Node.js/Express application organised as feature modules, with a fixed layering inside each module.

- One deployable unit and one process.
- One folder per feature under `src/modules/<feature>/`, each holding `*.routes.js`, `*.controller.js`, `*.service.js` and `*.validation.js`.
- Cross-cutting code lives outside the modules: `src/middlewares` (auth, rate limit, validation), `src/config` (shared Prisma client), `src/utils` (`ApiError`, pagination).
- Communication with external systems lives in `src/integrations/<name>` and is isolated behind a provider.
- Request flow: `Client -> Routes -> Controller -> Service -> Prisma -> PostgreSQL`. Authentication, authorization and validation run as middleware before the controller.

## Alternatives considered

1. **Plain monolith without module boundaries.** Fastest to start, but coupling grows quickly with nine domains and several contributors.
2. **Microservices.** Independent scaling and deployment, but it adds networking, service discovery, monitoring and distributed data consistency. None of that pays off at this size.

## Consequences

Positive
- Clear ownership: each module can be developed and tested on its own (services are tested with a mocked Prisma client).
- Shared security controls are written once as middleware.
- Deployment stays simple: one image, one database.

Negative
- The whole backend scales and deploys as one unit.
- Module boundaries are a convention, not enforced by tooling. Nothing stops a controller from importing another module's service. Import rules (for example ESLint `no-restricted-imports`) would make the boundary enforceable.

## Related

- [Architecture overview](../architecture/overview.md)
- [Modules, boundaries and dependencies](../architecture/modules.md)
- `docs/technology-stack.md`, section 10
