# ADR-003: Database-owned content and code-owned formulas

- Status: Accepted
- Date: 2026-08-20
- Stage: 0

## Context

Editors need to manage calculator explanations, sources, rules, materials, and SEO metadata, while calculation behavior must remain reviewable, testable, and safe to deploy.

## Decision

MySQL will store editorial content, validated rule/material data, source records, and references to known formula keys and versions. Executable formula implementations and schemas remain version-controlled TypeScript code. Arbitrary expressions, `eval`, and dynamic function compilation are prohibited.

## Consequences

Editorial releases can change content and versioned data without embedding code in records. Publication integrity checks must later verify that every referenced definition, formula, rule, and material version exists before a calculator is published.
