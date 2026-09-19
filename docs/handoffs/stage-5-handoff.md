# Stage 5 Mandatory Handoff Report

## 1. Stage and status

- **Stage:** Stage 5 — Prototype 4: Paver Base
- **Status:** **PASS**; Stage 5 local technical implementation and acceptance gate have been approved by the product owner.
- **Baseline:** Before editing, `main`, `origin/main`, and peeled `stage-4-complete` all resolved to `3ce19169564b2314bee15eb70e868a154ef883ea`; ahead/behind was `0/0`; the working tree was clean; `stage-5-complete` did not exist.
- **Working tree:** Contains only uncommitted Stage 5 implementation, tests, documentation, and evidence. No file was deleted.
- **Git closeout:** Separately authorized by the product owner. When the initial handoff was generated, Stage 5 was uncommitted and no GitHub Actions run or tag existed. The actual final commit, CI run, and tag status will be reported in the closeout result.
- **Tag gate:** `stage-5-complete` may be created only after the complete GitHub Actions workflow passes for the final pushed Stage 5 commit, and must point to that exact green commit.
- **Advancement:** Stage 6 has not been approved or started.

## 2. Outcome

Implemented the production `/pavers/paver-base-calculator/` page, calculator key `paver_base`, and the registered `layer_volume_v1@1.0.0` formula plugin. The page supports Imperial and Metric rectangle geometry, multiple included areas, full-depth rectangular exclusions, patio/walkway/driveway/custom applicability, independent aggregate-base and bedding layers, sourced or custom depth references, user-confirmed final compacted depth, explicit loose-volume multiplier, explicit waste, optional purchase bulk density, bulk or package purchase bases, optional minor-unit-safe cost, shopping-list output, and an accessible not-to-scale layer cross-section.

Compacted design volume, loose material volume, waste quantity, and purchase volume remain distinct per layer. The formula never infers a loose multiplier from a Proctor or relative-compaction percentage. Density is omitted unless supplied and is accepted only as a purchase/loose bulk basis. Package counts round up with exact-boundary tolerance; absent package capacity or price never produces a fabricated package count or cost.

Two source-backed, versioned references were added as validated, non-executable TypeScript data:

| Rule                                       | Version | Scope                                                                                                                                    | Provenance                                                                                                                                 |
| ------------------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `belgard_pedestrian_base_4_6in_reference`  | `1.0.0` | Reference range of 4–6 in compacted granular aggregate for conventional residential patio/walkway use; user must confirm the final depth | Belgard, manufacturer installation guidance, United States, _Paver and Wall Installation Guidelines_, “Base” section, retrieved 2026-09-18 |
| `belgard_pedestrian_bedding_1in_reference` | `1.0.0` | Reference minimum of 1 in bedding sand for the same limited application; user must confirm the final depth                               | Belgard, same official guidance, “Bedding Sand” section, retrieved 2026-09-18                                                              |

Official source: [Belgard installation guidance](https://www.belgard.com/plan-design/installation-beyond/installation/). Neither reference supplies a loose-volume multiplier, density, waste, package capacity, or price. Driveways, custom applications, weak subgrade, freeze–thaw, permeable systems, commercial/heavy loading, and other special conditions require custom inputs and project-specific verification.

## 3. Files changed

No files were deleted. The Stage 5 working tree contains 34 changed or new files including this report and the browser evidence log:

- Application, routing, shell, and page: `app/Http/Controllers/PaverBaseController.php`, `routes/web.php`, `resources/views/calculators/paver-base.blade.php`, `resources/views/layouts/app.blade.php`, `resources/js/app.ts`, `resources/css/app.css`.
- Calculator registration and shared contracts: `resources/js/calculator/catalog.ts`, `resources/js/calculator/catalog-validator.ts`, `resources/js/calculator/contracts.ts`, `resources/js/calculator/definition.ts`, `resources/js/calculator/validation.ts`, `resources/js/calculator/units.ts`, `resources/js/calculator/precision.ts`, `resources/js/calculator/preview/generic-shell.ts`.
- Stage 5 definition, formula, rules, identifiers, and progressive UI: `resources/js/calculator/paver-base-identifiers.ts`, `resources/js/calculator/definitions/paver-base.ts`, `resources/js/calculator/formulas/layer-volume-v1.ts`, `resources/js/calculator/rules/paver-layers.ts`, `resources/js/calculator/pages/paver-base.ts`.
- TypeScript tests and fixtures: `tests-ts/calculator/paver-layer-rules.test.ts`, `tests-ts/formulas/paver-base.test.ts`, `tests-ts/calculator/catalog-validator.test.ts`, `tests-ts/calculator/precision-purchasing.test.ts`, `tests-ts/fixtures/golden/paver-base.ts`, `tests-ts/fixtures/golden/index.ts`.
- PHP feature and route-gate tests: `tests/Feature/PaverBasePageTest.php`, `tests/Feature/CalculatorCoreStageOneTest.php`, `tests/Feature/DrywallScrewPageTest.php`, `tests/Feature/FlooringBoxPageTest.php`, `tests/Feature/HomePageTest.php`.
- Documentation and evidence: `README.md`, `docs/calculators/paver-base.md`, `docs/evidence/stage-5-browser-evidence.md`, `docs/handoffs/stage-5-handoff.md`.

## 4. Database changes

None. No migration, model, seeder, CMS/admin table, database rule editor, stored executable expression, or production data was added. Source references remain versioned, schema-validated TypeScript seed data; this does not implement Stage 6.

## 5. Architecture and key decisions

- `layer-volume-v1.ts` is the sole executable Paver Base formula. It is deterministic and has no DOM, HTML, network, storage, database, analytics, `eval`, or dynamic-function dependency.
- All physical calculations normalize to SI: net area is included rectangle area less exclusions; compacted volume is net area × confirmed compacted depth; loose volume is compacted volume × explicit multiplier; purchase volume is loose volume plus explicit waste. Each enabled layer runs independently.
- A loose-volume multiplier is a user/supplier/site input constrained to `1.00–3.00`; a value below 1, including `0.95`, fails validation. The UI, method text, tests, and assumptions explicitly state that Proctor/relative-compaction percentage is not converted into volume expansion.
- `paver-layers.ts` owns schema `1.0.0`, two published references, two separately identified custom references, schema validation, lookup, applicability checks, and provenance conversion. Published references require semantic version, HTTPS source, retrieval date, citation, applicability, limitations, and warnings.
- Sourced references are limited to patio/walkway and do not silently apply to driveways or custom projects. The final compacted depth always requires an explicit confirmation checkbox. Values outside the sourced range require switching to custom rather than silently overriding the reference.
- Density is optional and must be a supplier-confirmed purchase/loose bulk density. Mass-based purchase methods fail without it. Compact density is never substituted.
- Purchasing reuses the existing exact-boundary package optimizer and integer minor-unit money primitives. Bulk volume, bulk mass, volume package, and mass package bases retain matching units and independent per-layer costs. Mixed currency suppresses a combined total.
- Shared contracts add density and ratio unit categories plus schema-driven material-layer fields. A dedicated `ratio_practical` display policy preserves an explicit `1.15` multiplier rather than displaying the less auditable `1.2` percent-style rounding.
- The cross-section is a result view-model (`paver_base_cross_section_v1`), not formula-bearing HTML. It lists only enabled layers, their confirmed depths, surface, and uncalculated subgrade; it is labeled not to scale and supplies a text alternative.
- Laravel/Blade supplies canonical metadata and useful source/method/limitation/caution content for SSR/no-JavaScript users. PHP, Blade, controllers, and editorial text contain no executable formula.
- Geometry is deliberately limited to existing rectangle, multi-area, and exclusion primitives. No unapproved polygon/circle excavation model was added.

## 6. Commands and verification results

| Command or check                                               | Result                                                                                                                                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline Git checks                                            | PASS: clean `main`; HEAD/origin/tag baseline `3ce19169564b2314bee15eb70e868a154ef883ea`; ahead/behind `0/0`; `stage-5-complete` absent                                                                              |
| Official-source verification                                   | PASS: Belgard official installation page supports the limited 4–6 in compacted aggregate and at-least-1-in bedding references; no multiplier, density, waste, price, or universal applicability was inferred        |
| `composer format`                                              | PASS (`pint`) using an official temporary Composer 2.10.3 PHAR because Composer was not installed on local PATH; temporary installer/PHAR stayed outside the repository                                             |
| `composer format:check`                                        | PASS (`pint`) under the same temporary Composer runtime                                                                                                                                                             |
| `npm run format` / `npm run format:check`                      | PASS; Prettier reported all matched files compliant                                                                                                                                                                 |
| `npm run lint`                                                 | PASS; ESLint zero warnings/errors                                                                                                                                                                                   |
| `php artisan test`                                             | PASS: **23 tests, 88 assertions**                                                                                                                                                                                   |
| `npm run test`                                                 | PASS: **16 test files, 173 tests**                                                                                                                                                                                  |
| Focused Stage 5 TypeScript tests                               | PASS: **2 files, 37 tests** for paver rules and formula; additional shared precision/catalog tests also pass in the full suite                                                                                      |
| `npm run typecheck`                                            | PASS; strict TypeScript, no emit                                                                                                                                                                                    |
| `php artisan calculators:validate`                             | PASS: **5 definitions, 5 formulas, 8 rules, 30 fixtures**                                                                                                                                                           |
| `npm run build`                                                | PASS; Vite 8.2.1, 47 modules; Paver chunk 14.94 kB (5.06 kB gzip); generated `public/build` remains ignored/untracked                                                                                               |
| `composer audit --no-interaction`                              | PASS; no security vulnerability advisories                                                                                                                                                                          |
| `npm audit --audit-level=high`                                 | PASS; 0 vulnerabilities                                                                                                                                                                                             |
| `git diff --check`                                             | PASS after the final closeout authorization update and report formatting                                                                                                                                            |
| `/up`                                                          | PASS: HTTP 200                                                                                                                                                                                                      |
| `/health`                                                      | **NOT VERIFIED / HTTP 503** locally: application `ok`, database `failed`, cache `ok` only under the process-local file-cache browser override. Local MySQL and Redis are unavailable; health logic was not weakened |
| `/pavers/paver-base-calculator/`                               | PASS: HTTP 200                                                                                                                                                                                                      |
| SSR/canonical/no-JavaScript inspection                         | PASS: trailing-slash canonical plus useful method, reference, assumptions, limitations, warnings, formula/schema versions, and `<noscript>` copy present in server response                                         |
| Browser console                                                | PASS: no errors or warnings across the recorded scenarios                                                                                                                                                           |
| Local MySQL, Redis, Docker, gitleaks                           | **NOT AVAILABLE / NOT VERIFIED**; the authorized final remote closeout CI must verify them                                                                                                                          |
| Secrets, machine paths, dynamic execution, formula duplication | PASS: no secret assignment, machine-specific absolute path, `eval`, dynamic function, or PHP/Blade/controller formula in Stage 5 files                                                                              |
| Tracked generated/prohibited paths                             | PASS: no `.env`, `vendor`, `node_modules`, `public/build`, dump, or log output added                                                                                                                                |

Ten Stage 5 golden fixtures cover sourced pedestrian references, custom application, multiple areas, exclusions, base only, base plus bedding, explicit multiplier/waste, density/mass, exact and round-up packaging, optional cost, bedding only, and Imperial/Metric equivalence. Every fixture traverses definition → normalization → rule validation → formula → result view-model without a DOM.

## 7. Acceptance gate

| #   | Acceptance item                                               | Status and evidence                                                                                                                                     |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `layer_volume_v1` is the only layer-volume formula            | PASS — registry, source scan, and PHP/Blade/controller scan                                                                                             |
| 2   | Compacted, loose, and purchase volumes separated              | PASS — independent metrics, shopping output, fixtures, and browser results                                                                              |
| 3   | Compaction convention unambiguous                             | PASS — explicit multiplier input and documented order                                                                                                   |
| 4   | No Proctor/relative-compaction conversion                     | PASS — validation rejects `0.95`; UI/docs/tests state the prohibition                                                                                   |
| 5   | Each layer calculated and displayed independently             | PASS — base-only, bedding-only, and combined tests/browser runs                                                                                         |
| 6   | Base and bedding purchasing not incorrectly merged            | PASS — separate shopping lines, capacities, quantities, and costs                                                                                       |
| 7   | Depth/reference rules include source and version              | PASS — schema/rule `1.0.0`, source URL/citation/retrieval/applicability                                                                                 |
| 8   | User can see and confirm final depth                          | PASS — required checkbox and field-linked errors                                                                                                        |
| 9   | Missing density omits mass                                    | PASS — dedicated test and 360 px result                                                                                                                 |
| 10  | Density state/basis explicit                                  | PASS — purchase/loose bulk basis only; mismatches fail                                                                                                  |
| 11  | Package rounding correct                                      | PASS — exact and just-over volume/mass boundaries                                                                                                       |
| 12  | Cost minor-unit safe                                          | PASS — integer minor units and `19.99` regression coverage                                                                                              |
| 13  | Imperial/Metric fixtures equivalent                           | PASS — physical results match; browser unit switching converts values                                                                                   |
| 14  | Unrealistic-depth warning exists                              | PASS — custom outlier test and caution path                                                                                                             |
| 15  | Invalid geometry/rule combinations fail clearly               | PASS — NaN/Infinity/negative/zero/unsafe, zero net area, applicability, source/version, density, package, and price coverage                            |
| 16  | Shopping list agrees with formula                             | PASS — fixture and package/cost assertions                                                                                                              |
| 17  | Cross-section agrees with enabled layers/depths               | PASS — view-model tests plus 360/768/1440 visual inspection                                                                                             |
| 18  | Page explicitly says estimate                                 | PASS — SSR notice and live result badge                                                                                                                 |
| 19  | No universal structural/code claim                            | PASS — page expressly denies structural design, guarantees, code, and engineer approval                                                                 |
| 20  | All four production formula families retain unified contracts | PASS — the four production formulas plus the Stage 1 dummy make the 5 definitions/formulas reported by catalog validation; all pipeline tests are green |
| 21  | Stage 0–4 regressions absent                                  | PASS — full PHP/TypeScript suites and prior calculator feature tests pass                                                                               |
| 22  | 360 px launch quality                                         | PASS — no overflow, readable two-layer result, visible focus/errors, 44+ px practical new-control targets, source/warning/cross-section visible         |

## 8. UI evidence

Permanent scenario log: `docs/evidence/stage-5-browser-evidence.md`. Full-page visual captures were recorded in the Stage 5 acceptance task at 360, 768, and 1440 CSS px; the 1024 px state was inspected through DOM/accessibility evidence.

- **360 × 900:** Empty submit focused the error summary and marked fields invalid. A valid 20 ft × 12 ft sourced patio showed 240 ft² net area; base 2.963/3.407/3.578 yd³ compacted/loose/purchase; bedding 0.741/0.815/0.872 yd³. The final result preserved `1.15 ×` and `1.1 ×`. No overflow; all new practical targets reached approximately 44 px or more.
- **768 × 900:** Metric conversion plus 1 m × 1 m exclusion, base bulk-mass density/cost, and bedding 20 L package/cost produced 21.3 m² net, 4180.361 kg base, 32 bedding packages, and USD 534.43 total. No overflow.
- **1024 × 900:** Sourced driveway rules failed with focused summary and no fallback. Custom driveway succeeded with cautions. Additional runs covered two included areas, sourced walkway, bedding only, base plus bedding, bulk volume, and partial cost without a fabricated unpriced layer cost. No overflow.
- **1440 × 900:** Unit round-trip plus base-only 50 lb packages produced 4.608 US ton required, 185 packages, 4.625 US ton purchased, and USD 1,572.50. Keyboard traversal entered the generated result links. No overflow.
- Canonical metadata, SSR/no-JavaScript content, live region, labels, warnings, source/version, shopping output, and the not-to-scale text-backed cross-section were inspected. Browser console warnings/errors: none.

## 9. Known limitations and risks

- Local MySQL, Redis, Docker, and gitleaks are unavailable. `/health` correctly remains non-green with a failed database check, and Redis was not verified. These are **NOT VERIFIED** locally and require the authorized final remote closeout CI; no health check was weakened.
- When the initial handoff was generated, Stage 5 was uncommitted and no push, GitHub Actions run, or `stage-5-complete` tag existed. Git closeout is now separately authorized; the actual final commit, CI, and tag results will be reported in the closeout result rather than predicted here.
- The Belgard references are manufacturer guidance retrieved on 2026-09-18, not code, structural design, or universal requirements. No effective date was invented. Users must verify current instructions and project/site conditions.
- Rectangles, multiple areas, and full-depth rectangular exclusions are supported. Sloped/nonuniform layers, excavation geometry, drainage, settlement, bearing capacity, geotextile, edge restraint, frost design, gradation, and cut/fill balancing are outside this stage.
- Purchase mass is only as reliable as the supplied loose/purchase bulk density. Moisture, gradation, handling, supplier basis, and achieved compaction can materially change actual quantities.
- Visual captures are retained as task artifacts while the repository contains the reproducible browser evidence log. A future closeout may add repository PNG copies if its approved browser harness exposes a safe filesystem export.
- The inherited CI risk remains: some third-party GitHub Actions declare Node.js 20 while the runner forces Node.js 24. It did not affect the last approved CI but has not been exercised for this unpushed stage.

## 10. Prohibitions check

- PASS — no Stage 6 CMS, admin, database-rule editor, or management route/page exists; negative route tests assert `/admin/calculators` remains 404.
- PASS — no additional Paver Quantity, Paver Sand, Polymeric Sand, bulk SEO, Project, account, cloud sync, share, payment, advertising, membership, merchant, affiliate, analytics-vendor, deployment, or Cloudflare feature was added.
- PASS — no executable formula or rule expression is stored in a database or duplicated in PHP, Blade, controllers, Alpine expressions, or editorial content.
- PASS — no fabricated source, multiplier, density, price, structural claim, compliance guarantee, or silent rule fallback exists.
- PASS — no `eval`, dynamic function compilation, DOM/network/storage formula dependency, secret, `.env`, production data, generated dependency/build output, dump, log, machine-specific absolute path, or temporary local PHP configuration is included.
- PASS — Stage 0–4 tests and fixtures remain active; route-gate assertions advanced only from the now-authorized Stage 5 route to the still-forbidden Stage 6 admin route.
- PASS — no destructive Git command, history rewrite, force push, commit, push, or tag operation occurred.

## 11. Next recommended action

Complete the separately authorized Stage 5 Git closeout: rerun all final gates, create and push a normal Stage 5 commit, require the complete GitHub Actions workflow to pass including MySQL, Redis, `/health`, gitleaks, tests, format/lint/typecheck/build, catalog validation, and audits, and only then create an annotated `stage-5-complete` tag on the final green commit. Report the actual final commit, CI run, and tag state after those operations. Do not begin Stage 6 without explicit approval by name.

WAITING FOR PRODUCT-OWNER APPROVAL BEFORE ENTERING STAGE 6.
