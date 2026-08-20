# Calculator repository guidance

## Project and stack

This repository builds an English-language home-improvement calculator and project-estimator product whose promise is: “Plan materials, quantities and costs for your home improvement project.” The locked stack is Laravel 13 on PHP 8.4, MySQL 8.4 LTS, Redis, Blade SSR, Tailwind CSS 4, Alpine.js, Vite, strict TypeScript, PHPUnit, and Vitest. The browser TypeScript Calculator Core becomes the single calculation source of truth from Stage 1 onward; Laravel must not duplicate formulas.

## Authority

Follow requirements in this order:

1. The product owner's latest explicit instruction.
2. `Calculator_Codex_Master_Development_Specification.md`.
3. `Calculator_Codex_Master_Prompt.md`.
4. This file and any more narrowly scoped `AGENTS.md`.
5. Existing repository conventions that do not conflict with the above.

If binding requirements conflict in a way that affects scope, architecture, calculations, indexed URLs, data integrity, security, or a stage boundary, document the conflict and stop for a product-owner decision.

## Stage gates

- Stages 0 through 12 are sequential approval gates. Work on exactly one explicitly authorized stage at a time.
- Do not implement, scaffold, or claim completion of later-stage behavior before that named stage is approved.
- Complete the current stage's required work, verification, evidence, acceptance checklist, and Mandatory Handoff Report before recommending advancement.
- Do not enter the next stage until the product owner explicitly approves it by name.
- If the current stage's Mandatory Handoff Report or acceptance gate fails, stop after documenting the evidence, exact blocker, and smallest recovery action.
- `calculators:validate`, `seo:validate`, and other stage-specific commands are required only after their corresponding functionality exists or when the active stage explicitly requires them. Never present a future command as a completed earlier-stage feature.

## Repository commands

Use the repository's locked dependency files and scripts. Run every check relevant to the active stage and record the exact result.

```bash
composer install
npm ci
php artisan migrate:fresh --seed

composer format
composer format:check
npm run format
npm run format:check
npm run lint

php artisan test
npm run test
npm run typecheck
npm run build

composer audit --no-interaction
npm audit --audit-level=high
```

For local development, run `php artisan serve` and `npm run dev` in separate terminals. CI is defined by `.github/workflows/ci.yml`; keep local documentation aligned with its real gates. Add and run `php artisan calculators:validate` starting with Stage 1, and `php artisan seo:validate` starting with Stage 9, unless a later approved specification revision changes those stages.

## Architecture and coding

- Preserve Laravel/Blade server-side rendering and use Alpine only for small progressive enhancements; do not introduce an SPA or an unapproved framework.
- Keep executable calculator logic in strict, deterministic, side-effect-free TypeScript. Never place formulas in PHP, Blade, Alpine expressions, database records, or editorial content.
- Normalize future physical calculations to SI base units. Unit-system switching must convert physical values, not reinterpret digits.
- Use `APP_NAME` and `APP_URL`; do not invent or hardcode the final brand, domain, provider, merchant, partner, or legal entity.
- Keep code, identifiers, tests, documentation, metadata, and public UI in English.
- Make focused changes, preserve unrelated work, and do not edit generated dependencies.
- Avoid `eval`, dynamic function compilation, executable database formulas, and fabricated rules, prices, densities, coverage, citations, authors, reviews, or credentials.

## Testing, UI, and security

- Add tests for important logic and regressions. Never weaken assertions, delete fixtures, or suppress failures merely to obtain a green result.
- Test normal, boundary, invalid, and equivalence behavior whenever the active stage touches calculation infrastructure.
- Design public UI mobile-first from 360 px and verify required responsive viewports. Target WCAG 2.2 AA, visible focus, keyboard access, useful labels, and a minimum practical 44 × 44 CSS-pixel target.
- Keep core public content server-rendered and understandable without calculator JavaScript.
- Validate input at trust boundaries, escape output, keep operational errors free of secrets, and keep admin/utility/result/share surfaces non-indexable where required.
- Do not expose secrets, raw tokens, production data, full project payloads, or sensitive measurements in code, browser bundles, logs, screenshots, fixtures, analytics, or handoffs.

## Files and Git safety

- Never commit `.env`, secrets, passwords, credentials, tokens, machine-specific absolute paths, database dumps, production/user data, logs, `vendor`, `node_modules`, `public/build`, or other generated artifacts.
- Do not use destructive Git commands, broad destructive filesystem commands, history rewriting, or force push. Do not discard unrelated changes.
- Use normal commits and non-forced pushes only after the active stage's acceptance gate passes and the product owner has authorized those Git actions.

## Definition of complete

A stage is complete only when all required in-scope deliverables exist, relevant formatting/linting/migration/test/typecheck/build/security checks have actually run and passed, UI evidence exists where required, the diff contains no regression or out-of-scope work, and every acceptance item is supported by evidence. Finish every stage with an evidence-based Mandatory Handoff Report using the exact 11-section structure in `Calculator_Codex_Master_Prompt.md`, an explicit advancement conclusion, and the required control line. Then stop and wait for product-owner approval.
