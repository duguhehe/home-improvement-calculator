# ADR-005: Bridge code-owned calculators to CMS publication with a deterministic manifest

- Status: Accepted
- Date: 2026-09-20
- Stage: 6 — CMS and administration

## Context

Calculator definitions, formula plugins, and executable rule validation belong to the strict TypeScript Calculator Core. Editorial metadata, structured content, source records, and publication state belong to Laravel and MySQL. The CMS must not duplicate formulas or treat database content as executable code, but publication still needs a deterministic way to prove that a requested definition, formula, rule, and version exists in the deployed frontend source.

## Decision

TypeScript generates `resources/data/calculator-manifest.json` from the registered catalog and validated published rule seeds. The artifact has a schema version, sorted definitions/formulas/rules, source identities, hashes of every Calculator Core TypeScript source file, and a SHA-256 digest over the canonical payload. `calculators:validate` checks that the committed artifact still matches the TypeScript catalog.

Laravel reads the artifact as data and independently verifies its schema, digest, and source-file hashes. Calculator publication uses a database transaction and row locks, then fails closed unless the record's route, definition, formula, required source records, and required versioned rule data exactly match the manifest. Database records never contain or compile executable expressions. Editing a published calculator returns it to draft/noindex; published dependencies cannot be edited, withdrawn, or removed while live content refers to them.

## Consequences

- TypeScript remains the only executable formula source.
- CMS editors can manage editorial content and provenance without being able to invent executable calculators.
- A catalog or seed change requires an explicit manifest regeneration and version-safe database migration/seed update.
- Deployments must run migrations/seeding and `php artisan calculators:validate`; a missing or stale manifest blocks publication and validation.
- The bridge is intentionally file-based and deterministic. It is not a second runtime formula implementation.
