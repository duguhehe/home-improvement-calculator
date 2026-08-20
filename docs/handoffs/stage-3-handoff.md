# Stage 3 Mandatory Handoff Report

## 1. Stage and status

- **Stage:** Stage 3 — Prototype 2: Flooring Box
- **Status:** **PASS**; local technical acceptance approved by the product owner
- **Baseline:** `main` at `9fda38c3cfa6a5fc7785f3e010db43cf56370f02`; `origin/main` and the peeled `stage-2-complete` annotated tag matched that commit before editing.
- **Git closeout:** Separately authorized by the product owner. When the initial handoff was generated, Stage 3 was uncommitted and GitHub Actions had not run. The final commit, CI run, and tag results are reported in the closeout result only after they actually exist.
- **Tag gate:** `stage-3-complete` may be created only after the complete GitHub Actions workflow passes for the final pushed commit, and must target that exact commit.
- **Scope control:** Only Flooring Box and the necessary reusable Calculator Core/UI extensions were implemented. Stage 4 has not started.

## 2. Outcome

Stage 3 adds the public, canonical `/flooring/flooring-box-calculator/` route and the registered `coverage_package_v1@1.0.0` TypeScript Formula Plugin. The calculator supports Imperial and Metric input, one or more rectangular included areas, optional rectangular exclusions, user-entered waste, coverage per box, optional price/currency, whole-box purchasing, optional minor-unit-safe cost, shopping-list output, assumptions, warnings, and provenance.

The complete execution path is definition → schema normalization → SI geometry → formula → contracts → result view-model → DOM renderer. Six Flooring Box golden fixtures cover the required basic, multi-area/exclusion, exact-coverage, round-up, unit-equivalence, and cost scenarios. The final catalog contains 3 definitions, 3 formulas, and 10 golden fixtures.

The SSR Blade page provides a useful heading, instructions, method, assumptions, limitations, canonical metadata, and no-JavaScript guidance without duplicating executable formula logic. Real-browser checks passed at 360, 768, 1024, and 1440 CSS px.

## 3. Files changed

### Flooring Box production feature

- `app/Http/Controllers/FlooringBoxController.php`
- `resources/views/calculators/flooring-box.blade.php`
- `resources/js/calculator/flooring-box-identifiers.ts`
- `resources/js/calculator/definitions/flooring-box.ts`
- `resources/js/calculator/formulas/coverage-package-v1.ts`
- `resources/js/calculator/pages/flooring-box.ts`
- `routes/web.php`
- `resources/js/app.ts`
- `resources/views/layouts/app.blade.php`
- `resources/css/app.css`

### Reusable Calculator Core and UI extensions

- `resources/js/calculator/contracts.ts`
- `resources/js/calculator/definition.ts`
- `resources/js/calculator/plugin.ts`
- `resources/js/calculator/validation.ts`
- `resources/js/calculator/purchasing.ts`
- `resources/js/calculator/engine.ts`
- `resources/js/calculator/create-engine.ts`
- `resources/js/calculator/result-view-model.ts`
- `resources/js/calculator/catalog.ts`
- `resources/js/calculator/catalog-validator.ts`
- `resources/js/calculator/preview/generic-shell.ts`
- `resources/js/calculator/ui/calculator-dom.ts`
- `resources/js/calculator/ui/length-input.ts`
- `resources/js/calculator/ui/rectangle-area-builder.ts`
- `resources/js/calculator/ui/result-dom.ts`
- `resources/js/calculator/pages/fence-post-spacing.ts` was refactored to consume the shared engine, validation, length-conversion, and result-rendering utilities; its formula and behavior were not changed.

### Tests, fixtures, documentation, and evidence

- `tests-ts/formulas/flooring-box.test.ts`
- `tests-ts/fixtures/golden/flooring-box.ts`
- `tests-ts/fixtures/golden/index.ts`
- `tests-ts/fixtures/golden/types.ts`
- `tests-ts/calculator/catalog-validator.test.ts`
- `tests-ts/calculator/precision-purchasing.test.ts`
- `tests/Feature/FlooringBoxPageTest.php`
- `tests/Feature/CalculatorCoreStageOneTest.php`
- `tests/Feature/FencePostSpacingPageTest.php`
- `tests/Feature/HomePageTest.php`
- `docs/calculators/flooring-box.md`
- `docs/evidence/stage-3-flooring-box-360.png`
- `docs/evidence/stage-3-flooring-box-1440.png`
- `README.md`
- `docs/handoffs/stage-3-handoff.md`

## 4. Database changes

**None.** No migration, model, seed data, database formula, executable expression, material record, merchant data, or production data was added. An isolated in-memory SQLite database was used only to verify the unchanged migrations and seeder.

## 5. Architecture and key decisions

- `area_collection` is a schema-driven reusable field kind with explicit item limits, safe SI length bounds, unit-system metadata, and path-specific length/width errors. The generic rectangle builder consumes this contract for both included and excluded areas.
- `coverage_package_v1` is deterministic, side-effect-free TypeScript. It imports geometry and purchasing helpers but has no DOM, HTML, network, storage, database, analytics-vendor, `eval`, or dynamic-code dependency.
- All physical dimensions normalize to SI before `calculateMultiArea` totals included rectangles and subtracts exclusions. Unit switching converts the current physical dimensions and box coverage instead of reinterpreting digits.
- Whole-package optimization uses a relative `1e-12` boundary tolerance to prevent floating-point noise from buying an extra box at exact coverage while deliberate overages still round up. Tests cover exact, just-over, and near-tolerance inputs and assert that purchased coverage is never below required coverage.
- Optional price remains a normalized decimal string until `parseMoneyToMinorUnits` validates the currency's supported precision and converts it to a safe integer. Cost multiplication uses integer minor units. No exchange rate or price lookup exists.
- Formula plugins can declare optional result metrics. The engine still enforces required output completeness, validates optional output keys, and rejects undeclared metrics. Empty renderer sections are omitted, so the cost section does not appear when price is absent.
- Shared `calculator-dom`, `length-input`, and `result-dom` utilities replace page-level duplication. Fence Post Spacing now consumes those shared boundaries, demonstrating reuse rather than copying its page implementation into Flooring Box.
- Errors focus a linked alert summary, set `aria-invalid`, and append the inline error identifier to `aria-describedby`. Native controls retain visible focus and practical 44–48 px targets.
- No ADR was added: these choices directly implement the Stage 3 specification and the approved Stage 1 Calculator Core contracts.

## 6. Commands and verification results

### Baseline, dependencies, and migration

- Baseline Git status, branch, HEAD/origin comparison, and local/remote annotated-tag inspection — **PASS**; clean Stage 2 baseline at the expected commit, and no pre-existing Flooring Box implementation or route.
- `composer install --no-interaction --prefer-dist --no-progress` — **PASS**; lock contents were installable, no dependency change was required, optimized autoload and package discovery completed. Composer is not on PATH, so the existing local Composer PHAR was used. Its advisory-filter refresh was initially unreachable in the restricted run; the later network-enabled audit completed successfully.
- `npm ci` — **PASS**; 202 packages installed, 203 audited, 0 vulnerabilities.
- `php artisan migrate:fresh --seed --force` with isolated SQLite `:memory:` — **PASS**; all 3 existing migrations and the seeder completed. An initial disposable newline-created SQLite artifact was rejected as non-database, deleted, and replaced by the passing in-memory run; no repository or user database was touched.

### Formatting, linting, tests, validation, and build

- `composer format` — **PASS**; Pint completed.
- `composer format:check` — **PASS**; Pint reported `passed`.
- `npm run format` — **PASS**; Prettier completed.
- `npm run format:check` — **PASS**; all files match Prettier.
- `npm run lint` — **PASS**; ESLint completed with zero errors or warnings.
- `php artisan test` — **PASS**; **17 tests, 55 assertions**.
- `npm run test` — **PASS**; **11 test files, 103 tests**.
- `npm run typecheck` — **PASS**; strict `tsc --noEmit` completed without errors.
- `php artisan calculators:validate` — **PASS**; **3 definitions, 3 formulas, 10 golden fixtures**.
- `npm run build` — **PASS**; Vite transformed 36 modules and emitted dedicated Flooring Box, Fence Post Spacing, shared result, Calculator Core, preview, CSS, and application chunks. `public/build` remains ignored.

### Security, HTTP, UI, and Git checks

- `composer audit --no-interaction` — **PASS**; no security vulnerability advisories found.
- `npm audit --audit-level=high` — **PASS**; 0 vulnerabilities.
- `git diff --check` — **PASS**.
- Source and production-bundle scans for private-key markers, credential/token patterns, machine paths, Formula Plugin browser/network/storage/dynamic-code access, PHP/Blade formulas, debug statements, and Stage 4 implementation — **PASS**; no actionable finding. Placeholder values in `.env.example` and parser variable names were reviewed as non-secrets.
- Tracking and ignore checks — **PASS**; `.env`, `vendor`, `node_modules`, `public/build`, and temporary verification files are ignored or absent from tracked changes.
- Route and SSR inspection — **PASS**; the exact Flooring Box route returns 200, includes its trailing-slash canonical URL, SSR method/assumption/limitation content, mount point, and no-JavaScript guidance. The Stage 4 route remains 404.
- `GET /up` — **PASS**, HTTP 200.
- `GET /health` — **LOCAL ENVIRONMENT UNVERIFIED**, HTTP 503 because no local MySQL or Redis service was available. The route executed; MySQL/Redis health must be verified by the existing CI environment after an authorized push.
- Real-browser calculation and layout checks — **PASS**; browser console contained no errors or warnings.
- GitHub Actions, final commit, push, and tag — **PENDING AUTHORIZED CLOSEOUT**; the initial handoff preceded Git closeout authorization. No commit hash, workflow result, or tag state is claimed before it exists; all are reported in the closeout result.

## 7. Acceptance gate

| Stage 3 acceptance item                         | Result | Evidence                                                                                                                                                                                          |
| ----------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Box count is always an integer                  | PASS   | Formula and range-invariant tests assert integral box counts across exact, boundary, multi-area, and 50 generated room lengths.                                                                   |
| Box count never undercovers required coverage   | PASS   | Package optimizer invariant and formula tests assert purchased coverage ≥ required coverage.                                                                                                      |
| Exact coverage does not add a box               | PASS   | Exact 100 ft² / 25 ft² fixture produces 4 boxes; near-tolerance tests prevent floating-noise overbuying.                                                                                          |
| Price math is minor-unit safe                   | PASS   | Decimal parsing produces integer minor units; 4 × USD 19.99 produces 7,996 minor units, and excess precision is rejected.                                                                         |
| Multiple rooms work                             | PASS   | Automated and browser scenarios total 120 ft² + 80 ft² before exclusions.                                                                                                                         |
| Exclusions work                                 | PASS   | One- and multiple-exclusion tests pass; zero/negative net area and excessive exclusions fail with field-associated errors.                                                                        |
| Imperial/Metric fixtures are equivalent         | PASS   | Paired golden fixtures agree in SI; browser conversion preserved dimensions and box coverage physically.                                                                                          |
| Shopping-list output is correct                 | PASS   | Fixtures and tests verify required/purchased quantities, whole package count, optional cost, and omitted-price behavior.                                                                          |
| Calculator Core components/contracts are reused | PASS   | Schema normalization, geometry, package, cost, plugin registry, catalog validation, result view-model, and shared UI utilities are used directly.                                                 |
| Stage 2 page code was not copied as reuse       | PASS   | Shared helpers were extracted and Fence Post Spacing was refactored to consume them; the Flooring page only owns its specific composition.                                                        |
| No PHP or Blade formula                         | PASS   | Controller is view-only; Blade contains explanatory SSR content and version provenance, while executable calculation remains TypeScript-only.                                                     |
| 360 px page is launch quality                   | PASS   | Mobile calculation, dynamic areas, validation/focus associations, result, cost, shopping list, 44–48 px targets, and zero horizontal overflow were verified in-browser.                           |
| Stage 0–2 have no regression                    | PASS   | All 17 PHP tests and 103 TypeScript tests, strict typecheck, catalog validation, build, existing routes, `/up`, and shared UI checks pass. Local service-backed `/health` awaits CI as disclosed. |

All Stage 3 functional acceptance items pass locally. The unavailable local MySQL, Redis, and gitleaks tools are explicitly deferred to the existing mandatory CI gates after an authorized push; no CI result is claimed in this report.

## 8. UI evidence

The production route is `/flooring/flooring-box-calculator/`. The calculator progressively enhances SSR content and preserves useful instructions, method, assumptions, and limitations when JavaScript is unavailable.

| Viewport    | Evidence                                                                                                                                                                                                                                     | Artifact                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 360 × 900   | Added/removed rooms and exclusions; linked/focused error summary; multi-room + exclusion + 10% waste + USD cost produced 190 ft² net, 209 ft² required, 11 boxes, 220 ft² purchased, 30 ft² surplus, and USD 219.89; no horizontal overflow. | [stage-3-flooring-box-360.png](../evidence/stage-3-flooring-box-360.png)   |
| 768 × 900   | Two-column calculator layout, two-column option fields, 44 px unit labels, 48 px add button, SSR/canonical content, and zero horizontal overflow.                                                                                            | Browser DOM/layout inspection                                              |
| 1024 × 900  | One-room + exclusion, zero-waste warning, 6-box shopping line, intentionally absent optional-cost section, two-column layout, and zero overflow.                                                                                             | Browser DOM/layout inspection                                              |
| 1440 × 1000 | Launch-width multi-room result with coverage, purchase, cost, shopping list, assumptions, warnings/provenance boundary, and zero overflow.                                                                                                   | [stage-3-flooring-box-1440.png](../evidence/stage-3-flooring-box-1440.png) |

Additional browser evidence confirms accessible labels/names, polite result live region, linked inline errors in `aria-describedby`, visible keyboard focus on native controls, add/remove behavior, Imperial → Metric physical conversion (`10 ft` → `3.048 m`; `20 ft²` → `1.858061 m²`), exact canonical metadata, useful SSR content, and no browser console errors or warnings.

## 9. Known limitations and risks

- Stage 3 local technical acceptance and a separate Git closeout are approved by the product owner. At initial handoff generation the changes were uncommitted and GitHub Actions had not run. The final hash, workflow URL/result, and tag evidence are reported only after the ordered closeout gates complete.
- Docker, local MySQL, local Redis, and a local gitleaks executable were unavailable. `/health` therefore returned 503 locally. The existing CI workflow must verify MySQL, Redis, gitleaks, and the service-backed health path on the final pushed commit.
- The Windows PHP installation has no default loaded configuration, and Composer is not on PATH. A temporary ignored PHP configuration enabled the required extensions during verification and was deleted; no machine path or temporary configuration remains in the diff.
- Some third-party GitHub Actions still declare Node.js 20 while the runner forces Node.js 24. This accepted, non-blocking Stage 2 risk was not changed because it did not affect local Stage 3 validation.
- Flooring Box supports rectangular included/excluded areas only. Irregular geometry, pattern matching, stair parts, installation direction, matching lots, damage, return policies, and material-specific waste recommendations intentionally remain user/site/product decisions.
- Currency is an identifier only. No exchange rate, merchant price, product data, or network request exists.

## 10. Prohibitions check

- **PASS:** No Drywall Screw, fastener-grid, paver-base, layer-volume, Stage 4 route, or other calculator implementation was added.
- **PASS:** No executable calculation was added to PHP, Blade, controllers, the database, editorial content, or Alpine.
- **PASS:** No `eval`, dynamic function compilation, executable database expression, Formula Plugin DOM/HTML access, network access, storage access, or analytics-vendor integration exists.
- **PASS:** No merchant price, exchange rate, affiliate link, advertisement, analytics transmission, membership, payment, CMS, Projects, bulk SEO, or deployment feature was added.
- **PASS:** No stack replacement, SPA conversion, secret, `.env`, production data, generated dependency/build artifact, or machine-specific path is included.
- **PASS:** Existing tests and fixtures were preserved and strengthened. No assertion was weakened or skipped.
- **PASS:** No destructive Git operation, history rewrite, force push, unrelated reset, or tag replacement is permitted. The authorized closeout is limited to a normal Stage 3 commit and push, green-CI verification, and creation of a new annotated tag on that green commit.

## 11. Next recommended action

Complete the separately authorized Stage 3 Git closeout in this order: rerun final local gates, commit and push normally, require the complete GitHub Actions workflow to pass (including MySQL, Redis, gitleaks, `/health`, dependency audits, Calculator validation, tests, typecheck, and build), and only then create and push the annotated `stage-3-complete` tag on the green commit. Report the final commit, CI run, and local/remote tag evidence in the closeout result. Do not begin Stage 4 until the product owner explicitly approves Stage 4 by name.

WAITING FOR PRODUCT-OWNER APPROVAL BEFORE ENTERING STAGE 4.
