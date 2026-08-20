# Stage 1 Mandatory Handoff Report

## 1. Stage and status

- **CURRENT_STAGE:** Stage 1 — Universal Calculator Engine Core
- **Status:** Complete
- **Date:** 2026-08-20
- **Branch:** `main`
- **Stage 0 baseline:** `b25159831dba1247131116bd064698e9cb93ff40`, annotated tag `stage-0-complete`
- **Stage 1 implementation commits:**
    - `98db8350d636ad0905d336586a640d4aac07cb1b` — universal Calculator Core, tests, preview, validation command, CI gate, and UI evidence.
    - `982c12d2c8653f0544137f5f92fe6b9c04a330c1` — exact false-positive fix for public fixture identifiers; pushed to `origin/main`.
- **CI:** PASS — GitHub Actions run `32348493621`, job `quality`, on `982c12d2c8653f0544137f5f92fe6b9c04a330c1`.
- **Tag:** No `stage-1-complete` tag was created; product-owner acceptance is still required.

## 2. Outcome

The repository now has a reusable strict TypeScript Calculator Core before any production calculator exists. It supports tested SI-based length, area, volume, mass, count, package, and currency units; explicit feet/inches parsing; safe schema-driven normalization; reusable line, rectangle, circle, multi-area, and exclusion geometry; named precision and rounding policies; package optimization and integer-minor-unit cost helpers; and standard material, package, cost, shopping-list, assumptions, warnings, visualization, and provenance contracts.

Calculator definitions bind typed fields to an exact formula key and semantic version. Formula plugins are registered by key and version, execute without DOM or HTML dependencies, return data-only contracts, and are checked before results cross into the renderer view-model boundary. A dummy development fixture proves the complete `definition → normalization → formula → result renderer` path in Imperial and Metric modes.

The generic schema-driven calculator shell is available only in `local` and `testing` environments at `/__dev/calculator-preview`. It is excluded from the production route table and returns both meta and HTTP `noindex, nofollow, noarchive` directives. It is an infrastructure preview, not a production calculator.

## 3. Files changed

### Calculator Core and contracts

- `resources/js/calculator/contracts.ts`
- `resources/js/calculator/definition.ts`
- `resources/js/calculator/units.ts`
- `resources/js/calculator/feet-inches.ts`
- `resources/js/calculator/geometry.ts`
- `resources/js/calculator/precision.ts`
- `resources/js/calculator/purchasing.ts`
- `resources/js/calculator/validation.ts`
- `resources/js/calculator/plugin.ts`
- `resources/js/calculator/registry.ts`
- `resources/js/calculator/engine.ts`
- `resources/js/calculator/result-view-model.ts`
- `resources/js/calculator/catalog.ts`
- `resources/js/calculator/create-engine.ts`
- `resources/js/calculator/catalog-validator.ts`
- `resources/js/calculator/validate-cli.ts`
- `resources/js/calculator/stage1-dummy-identifiers.ts`
- `resources/js/calculator/definitions/stage1-dummy.ts`
- `resources/js/calculator/formulas/stage1-dummy.ts`

### Generic development shell and application integration

- `resources/js/calculator/preview/generic-shell.ts`
- `resources/views/dev/calculator-preview.blade.php`
- `resources/js/app.ts`
- `resources/css/app.css`
- `resources/views/layouts/app.blade.php`
- `routes/web.php`

### Validation command, configuration, CI, and documentation

- `app/Console/Commands/ValidateCalculators.php`
- `bootstrap/app.php`
- `package.json`
- `tsconfig.json`
- `.github/workflows/ci.yml`
- `README.md`
- `docs/handoffs/stage-1-handoff.md`

### Automated tests and golden fixtures

- `tests-ts/fixtures/golden/stage1-dummy.ts`
- `tests-ts/calculator/units.test.ts`
- `tests-ts/calculator/feet-inches.test.ts`
- `tests-ts/calculator/validation.test.ts`
- `tests-ts/calculator/geometry.test.ts`
- `tests-ts/calculator/precision-purchasing.test.ts`
- `tests-ts/calculator/pipeline.test.ts`
- `tests-ts/calculator/catalog-validator.test.ts`
- `tests/Feature/CalculatorCoreStageOneTest.php`

### UI evidence

- `docs/evidence/stage-1-calculator-preview-360.png`
- `docs/evidence/stage-1-calculator-preview-768.png`
- `docs/evidence/stage-1-calculator-preview-1024.png`
- `docs/evidence/stage-1-calculator-preview-1440.png`

No files were deleted. No migration, lock file, Stage 0 ADR, or unrelated application file was changed.

## 4. Database changes

None. No migration, table, column, index, seeder, or factory was added or modified. No executable expression or formula was stored in MySQL.

The existing three Laravel baseline migrations and seeder passed `migrate:fresh --seed --force` against isolated SQLite locally and MySQL 8.4 in CI. Local migration data was disposable; CI used disposable service containers. Existing Laravel rollback/drop behavior is unchanged.

## 5. Architecture and key decisions

- Laravel continues to own routing and Blade SSR. The strict TypeScript Calculator Core is the only calculation source of truth.
- Physical quantities normalize to SI base units before formula execution. Unit conversion constants are code-owned and tested.
- Formula plugins are deterministic data functions registered by stable key plus semantic version. Formula source is separate from definitions and UI.
- The engine validates returned formula provenance, metric completeness, finite values, and the invariant that shopping-list purchase quantities cannot be below required quantities before rendering.
- Calculator field schemas are discriminated unions for measurements, numbers, percentages, money, selects, and booleans. Definitions bind fields, unit systems, formula versions, provenance references, and renderer sections.
- The result renderer converts data contracts into display-only view models. It performs formatting but never recalculates formulas.
- `php artisan calculators:validate` delegates to the canonical TypeScript catalog validator under Node.js 24. It validates stable identifiers, semantic versions, source paths, definitions, field completeness, unit compatibility, formula input/output bindings, renderer bindings, rule/material references, golden fixture coverage, expected output, and forbidden formula APIs.
- The noindex preview is environment-gated and dynamically loads its shell chunk only when the preview mount point exists.
- Initial CI run `32347903091` reported six `generic-api-key` false positives on public `key: 'stage1_dummy_…'` identifiers. The fix extracted public values into `ID` constants and renamed the fixture's own identifier field to `id`; no gitleaks rule or path was disabled or weakened. Run `32348493621` then passed gitleaks and every remaining gate.
- No new ADR was needed because these choices implement the master specification and accepted ADR-001 through ADR-004 directly.

## 6. Commands and verification results

### Baseline, installation, and migration

- `git status --short --branch`, `git rev-parse HEAD`, `git rev-parse stage-0-complete^{}`, and remote inspection — **PASS**; clean `main`, Stage 0 commit/tag/remote baseline matched before editing.
- `composer install --no-interaction --prefer-dist --no-progress` — **PASS**; lock contents verified, no dependency changes required, optimized autoload regenerated. Composer was invoked through the existing local Composer 2 PHAR because it was not on PATH.
- `npm ci` — **PASS**; 202 packages installed, 203 audited, 0 vulnerabilities.
- `php artisan migrate:fresh --seed --force` — **PASS**; 3 existing migrations and seeding completed locally. CI independently passed the same command against MySQL 8.4.

### Formatting, linting, tests, validation, and build

- `composer format:check` — **PASS**; Pint reported `passed`.
- `npm run format:check` — **PASS**; all files match Prettier.
- `npm run lint` — **PASS**; ESLint completed with zero warnings or errors.
- `php artisan test` — **PASS**; **11 tests, 30 assertions**.
- `npm run test` — **PASS**; **8 test files, 54 tests passed**.
- `npm run typecheck` — **PASS**; strict `tsc --noEmit` completed without errors.
- `php artisan calculators:validate` — **PASS**; **1 definition, 1 formula, 2 golden fixtures** validated.
- `npm run build` — **PASS**; Vite transformed 20 modules and generated a 46.57 kB CSS asset, 54.35 kB main JavaScript asset, and 16.95 kB lazy generic-shell chunk. Build output remains ignored.

### Security, dependency, HTTP, UI, and Git checks

- `composer audit --no-interaction` — **PASS** after approved network access; no security vulnerability advisories found. The first sandboxed attempt could not reach Packagist and was not represented as a pass.
- `npm audit --audit-level=high` — **PASS**; 0 vulnerabilities.
- Focused `rg -l` scans for private-key/token signatures, machine-specific paths, formula DOM/network/storage/eval APIs, debug code, and server configuration in the production bundle — **PASS**; no findings.
- `git check-ignore` and `git ls-files` checks — **PASS**; `.env`, ignored temporary PHP/router files, `vendor`, `node_modules`, `public/build`, and local data are not tracked.
- `git diff --check` and staged diff review — **PASS**; no whitespace errors, dead/debug code, repeated formulas, unrelated changes, or out-of-stage implementation.
- HTTP `GET /up` — **PASS**, 200.
- HTTP `GET /health` — **PASS**, 200 with application, database, and cache checks `ok`.
- HTTP `GET /__dev/calculator-preview` in local mode — **PASS**, 200 with matching meta and `X-Robots-Tag` noindex directives.
- Production `php artisan route:list --json` inspection — **PASS**; 0 routes under `__dev/*`.
- Browser interaction — **PASS**; empty submit produced a linked, focused error summary; `12 ft 6 in` rendered `12.5 ft`; switching to Metric converted the existing input to `3.81 m` rather than reinterpreting digits; result provenance rendered; browser warnings/errors were empty.
- Responsive browser checks at 360, 768, 1024, and 1440 px — **PASS**; heading/form remained visible, control height was about 48 CSS px, and no horizontal overflow occurred.

### CI and Git status

- GitHub Actions run `32347903091` on `98db835` — **FAIL**, stopped at gitleaks because of six public-ID false positives; no later quality step ran. The exact non-secret cause was fixed without weakening scanning.
- GitHub Actions run `32348493621` on `982c12d` — **PASS** in 1m13s; checkout, gitleaks, PHP/Node setup, Composer/npm installs, MySQL migration/seeding, both formatters, PHPUnit, ESLint, typecheck, `calculators:validate`, Vitest, Vite build, and both audits passed.
- `main` and `origin/main` both pointed to `982c12d2c8653f0544137f5f92fe6b9c04a330c1` with a clean worktree before this handoff document was created.

## 7. Acceptance gate

| Stage 1 acceptance item                                                       | Result | Evidence                                                                                                                                                                        |
| ----------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core tests cover unit conversion and invalid numeric states                   | PASS   | Exact constants and round trips are tested across required categories; NaN, infinities, overflow, zero, negative, malformed, unsafe, and inclusive boundary states are covered. |
| Dummy fixture passes `definition → normalization → formula → result renderer` | PASS   | Two golden fixtures pass in Imperial and Metric modes; `calculators:validate` executes and verifies both.                                                                       |
| Formula code does not access DOM                                              | PASS   | Vitest runs the entire pipeline in the Node environment with no `document`; source validation and focused scans reject DOM APIs.                                                |
| Formula code does not depend on HTML                                          | PASS   | Formula plugins return only typed data contracts; HTML exists only in the generic shell/view boundary. Formula source scan passes.                                              |
| TypeScript remains strict                                                     | PASS   | Existing strict and `noUncheckedIndexedAccess` settings remain enabled; `npm run typecheck` and CI pass.                                                                        |
| Frontend bundle contains no server secrets                                    | PASS   | Focused production-bundle scan has no findings; gitleaks passes in CI; build output contains only the lazy preview/core data needed for the dev route.                          |
| `calculators:validate` verifies definition, formula, and version integrity    | PASS   | Command validates 1 definition, 1 exact formula version, field/renderer/provenance bindings, source restrictions, and 2 fixtures; CI now executes it.                           |
| Existing Stage 0 tests, build, health checks, and CI do not regress           | PASS   | PHPUnit increased to 11 tests/30 assertions, Vitest to 54 tests; build, `/up`, `/health`, migration, and final CI all pass.                                                     |

All Required work and the Stage 1 acceptance gate are satisfied.

## 8. UI evidence

The only Stage 1 UI is the development-only, non-indexable route `/__dev/calculator-preview`; it is not present in the production route table.

| Viewport   | Evidence                                                                                                                            | Artifact                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 360 × 900  | Single-column mobile layout, visible schema field/unit controls/result, approximately 48 px control height, no horizontal overflow. | [stage-1-calculator-preview-360.png](../evidence/stage-1-calculator-preview-360.png)   |
| 768 × 900  | Responsive two-column shell activates without overflow; form and result remain readable.                                            | [stage-1-calculator-preview-768.png](../evidence/stage-1-calculator-preview-768.png)   |
| 1024 × 900 | Desktop grid, visible form/result/provenance, no overflow.                                                                          | [stage-1-calculator-preview-1024.png](../evidence/stage-1-calculator-preview-1024.png) |
| 1440 × 900 | 76 rem maximum shell, 467/701 px content/form columns, visible footer, no overflow.                                                 | [stage-1-calculator-preview-1440.png](../evidence/stage-1-calculator-preview-1440.png) |

The browser DOM inspection also verified visible labels, explicit unit-system radios, error summary links, inline errors, an `aria-live` result boundary, unit conversion on switch, and formula provenance. Browser console warnings/errors were empty.

## 9. Known limitations and risks

- The Windows host still has no default PHP configuration and Composer is not on PATH. An ignored temporary CLI configuration loaded the required extensions, and the existing Composer 2 PHAR ran repository scripts. No machine path or temporary file is committed.
- Docker, local MySQL, and local Redis were unavailable. Local migration/HTTP checks used isolated SQLite plus array-backed cache/session. Final CI independently passed with MySQL 8.4 and Redis 7.4 services.
- GitHub Actions reports the known non-blocking warning that `actions/checkout@v4`, `actions/setup-node@v4`, and `gitleaks/gitleaks-action@v2` still declare Node.js 20 while the runner forces Node.js 24. All final CI steps pass; this remains the product owner's accepted Stage 0 risk.
- `calculators:validate` intentionally relies on the repository-locked Node.js 24 native TypeScript execution path. Node 24 is already required by `.nvmrc`, README, local verification, and CI.
- The generic shell and dummy pass-through plugin are infrastructure fixtures only. No production formula, rule default, material coverage, package size, price, or source has been invented.

No Stage 1 blocker or unverified acceptance item remains.

## 10. Prohibitions check

- No Fence Post Spacing, Flooring Box, Drywall Screw, Paver Base, or other production calculator formula or prototype was implemented.
- No public or indexable calculator page was added. The only preview is local/testing-only and has defense-in-depth noindex directives.
- No Stage 2 behavior, CMS, Projects, bulk SEO pages, analytics, advertising, affiliate, membership, payment, or deployment feature was added.
- No executable expression is stored in MySQL. No `eval`, dynamic function construction, DOM, HTML, Alpine, storage, or network dependency exists in formula source.
- No calculation formula was duplicated in PHP, Blade, Alpine, content, or database data.
- Laravel SSR, Alpine progressive enhancement, Tailwind, Vite, strict TypeScript, PHPUnit, and Vitest were preserved; the application was not converted to an SPA.
- No test, fixture, assertion, lint rule, or gitleaks rule was removed, skipped, weakened, or globally allowlisted. The false positive was fixed in public identifier construction.
- No secret, `.env`, production/user data, machine absolute path, dependency directory, local database, or build output was committed.
- No destructive Git command, history rewrite, force push, or unrelated file reset was used.
- No `stage-1-complete` tag was created.

## 11. Next recommended action

Stage 1 is complete and can be submitted to the product owner for acceptance. After explicit product-owner approval only, the next stage is **Stage 2 — Prototype 1: Fence Post Spacing**. Do not start Stage 2 or create the Stage 1 completion tag before that approval.

WAITING FOR PRODUCT-OWNER APPROVAL BEFORE ENTERING STAGE 2.
