# ADR 001: Feature-oriented project structure

## Status

Accepted

## Context

The application combines a public institutional experience with authenticated
member and administration functionality. The codebase should remain easy to
navigate as those capabilities grow.

## Decision

Business capabilities live under `src/features` and are organized by domain.
Shared visual primitives live under `src/components`, while infrastructure
integrations live under `src/services`.

Direct Firebase access from presentation components is avoided.

## Consequences

- Domain code remains discoverable.
- Features can evolve with limited coupling.
- Shared abstractions are created only when multiple domains actually need them.
- Future integrations can be introduced without reorganizing the entire application.
