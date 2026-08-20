# ADR-004: Immutable, versioned calculation snapshots

- Status: Accepted
- Date: 2026-08-20
- Stage: 0

## Context

Formula code, rule data, and material data will evolve. A saved project must not silently change when a later release updates any of those inputs.

## Decision

Every future saved calculation stores its inputs, result, formula key/version, applicable rule-set versions, material versions, and calculation timestamp as a traceable snapshot. Reopening an older snapshot may offer an explicit recalculation, but replacement occurs only after the user can see the changed result.

## Consequences

Snapshot schemas require compatibility tests and deliberate migrations. Storage will duplicate some derived result data in exchange for historical integrity, explainability, and safe comparisons across versions.
