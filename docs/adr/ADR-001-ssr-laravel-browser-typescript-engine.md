# ADR-001: Laravel SSR with a browser TypeScript calculation engine

- Status: Accepted
- Date: 2026-08-20
- Stage: 0

## Context

The product needs crawlable editorial pages and reusable, interactive calculators. Maintaining the same formula independently on the server and in the browser would create correctness and versioning risk.

## Decision

Laravel owns routing, Blade server-side rendering, persistence, editorial systems, SEO, authorization, queues, and operations. A strict browser TypeScript Calculator Core will become the single source of truth for parsing, units, geometry, formulas, package optimization, cost, warnings, assumptions, provenance, visualization view models, and shopping-list output.

Calculator formulas will not be implemented in PHP, Blade, Alpine expressions, or database expressions. The application will not be an SPA.

## Consequences

Core explanatory content remains available without JavaScript. Calculator interaction can be code-split and progressively enhanced. Persisted results must be validated as data by Laravel while retaining the TypeScript-produced provenance needed for auditability.
