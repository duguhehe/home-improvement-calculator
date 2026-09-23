# Stage 7 Mandatory Handoff Report

## 1. Stage and status

Stage 7 — Project Estimator. **Local technical acceptance: PASS and product-owner approved.** Stage 7 Git closeout has been authorized separately. The required anonymous share journey was completed in a cookie-isolated browser context by using distinct `127.0.0.1` owner and `localhost` recipient origins. The initial handoff was generated before Stage 7 was committed or CI was run. Final commit, CI, and tag results will be reported in the closeout result; `stage-7-complete` may be created only after the final pushed commit's GitHub Actions run succeeds. Stage 8 has not been approved and has not started.

Baseline: `main`, `origin/main`, and peeled `stage-6-complete` were all `66d6efc61a74f148084be6572fa1da26339d2c21` with ahead/behind 0/0 and a clean worktree before Stage 7 edits. The product owner subsequently approved local technical acceptance and separately authorized this Git closeout.

## 2. Outcome

Anonymous projects can retain results from all four existing prototype calculators, reopen saved inputs, calculate a candidate without changing the saved result, compare user-readable old/new values, and explicitly confirm a new immutable snapshot. Users can rename and reorder items, consolidate only explicitly compatible materials, review package quantities and minor-unit-safe costs, print, and create or revoke a read-only share. Private routes are noindex and no-store. No fifth calculator, new formula, ordinary account system, or Stage 8 behavior was added.

## 3. Files changed

- Added migration `database/migrations/2026_09_22_000000_create_project_tables.php`.
- Added models `app/Models/Project.php`, `ProjectItem.php`, `ProjectItemSnapshot.php`, `ProjectShoppingSnapshot.php`, `ProjectShoppingLine.php`, and `ProjectShare.php`.
- Added ownership, validation, and persistence services under `app/Services/`: `AnonymousProjectAccess.php`, `ProjectSnapshotValidator.php`, and `ProjectEstimatorService.php`; modified `JsonDataComparator.php` for deterministic snapshot digests.
- Added `ProjectController.php`, `ProjectShareController.php`, and `PrivateProjectHeaders.php`; modified `routes/web.php` and `AppServiceProvider.php` for private routes and rate limits.
- Added `resources/js/project/{snapshot,shopping,http,page,share-bootstrap,calculator-action}.ts` and `resources/views/projects/{index,show,print,share-bootstrap}.blade.php`.
- Modified `resources/js/app.ts`, the four existing calculator page adapters, `resources/js/calculator/ui/rectangle-area-builder.ts`, calculator and layout Blade views, and `resources/css/app.css` for saved-input restoration, Add to Project, private project UI, print, and responsive controls.
- Modified `resources/js/calculator/manifest.ts`, `config/calculators.php`, generated source-controlled `resources/data/calculator-manifest.json`, and its TypeScript test to publish the manifest's declared input/rule contract (schema 1.3.0); formula semantics and 30 golden fixtures were not changed.
- Added `tests/Feature/ProjectEstimatorTest.php` and `tests-ts/project/snapshot-shopping.test.ts`; modified the existing CMS route-security test to assert the authorized private route rather than its former absence.
- Added `docs/evidence/stage-7-browser-evidence.md` and seven sanitized JPEG screenshots under `docs/evidence/stage-7/`, plus this report. No tracked file was deleted.

## 4. Database changes

The new tables are `projects`, `project_items`, `project_item_snapshots`, `project_shopping_snapshots`, `project_shopping_lines`, and `project_shares`. Public IDs are UUIDs. Project owner and share secrets are stored only as SHA-256 hashes. Item and shopping snapshots are append-only through their model APIs; current snapshot pointers and source revisions identify active versions. Shopping lines retain source snapshot IDs and contributing item IDs. A separate, newly created disposable SQLite database completed fresh migration/seed, Stage 7 rollback, and re-migration. The project seeder did not create owners, projects, shares, or secrets. MySQL migration execution is **NOT VERIFIED locally**.

## 5. Architecture and key decisions

Laravel owns SSR, private authorization, transactions, persistence, rate limiting, CSRF, privacy headers, and rendering validated saved view models. Strict TypeScript remains the only owner of calculator execution, material compatibility, unit normalization for shopping, package rounding, and money arithmetic. No PHP or Blade formula, package optimization, unit conversion, or cost roll-up was added.

The versioned project snapshot contains calculator/definition/formula identity, manifest schema/digest, unit system, raw and normalized inputs, result, provenance, renderer view model, and calculation time. The server checks declared inputs, published calculator/manifest alignment, rule provenance, size/depth, finite numbers, safe strings, and payload integrity. An edit does not recalculate on page load; the candidate is compared in displayed units and saved only after explicit confirmation. Historical snapshots remain. A stale manifest warning leaves the saved result untouched.

An owner secret uses 32 cryptographically random bytes, is hashed in storage, and is carried by a Laravel-encrypted, HttpOnly, SameSite=Lax cookie (Secure in production). Project ID plus constant-time token-hash comparison gates every private owner operation; unauthorized access returns 404. Clearing the cookie prevents anonymous recovery; this stage does not introduce ordinary user accounts.

A share secret also uses 32 random bytes. The database stores only its hash. Creation returns it once in a URL fragment; the bootstrap script removes the fragment from history before a CSRF-protected POST exchange. A short-lived HttpOnly session then opens a clean read-only URL. Every read rechecks revocation, and the shared page has no mutation controls. Referrer policy is `no-referrer`, and no third-party project-payload integration was added.

Generic calculator labels do not establish product identity. The TypeScript compatibility key includes stable material key, explicit product identity and specification, normalized unit dimension, package configuration, regional attributes, and currency/price. Unconfirmed or incompatible lines remain separate. Compatible quantities are combined before package rounding. Package and subtotal money uses integer minor units; mixed currencies or any unpriced line suppress a single complete overall estimate. New shopping versions reference current item snapshots and never overwrite prior versions.

## 6. Commands and verification results

All commands below were executed during this Stage 7 run unless marked otherwise. The temporary official Composer PHAR was used because `composer` was not on PATH; it ran the repository's `format`, `format:check`, and `audit` scripts without changing Composer files.

| Check                                                  | Result                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Initial Git branch/status/HEAD/origin/tag/ahead-behind | PASS; clean `main` at the Stage 6 baseline, 0/0.                                                                                                                                                                                                                                |
| `composer format` and `composer format:check`          | PASS (Pint).                                                                                                                                                                                                                                                                    |
| `npm run format` and `npm run format:check`            | PASS (Prettier).                                                                                                                                                                                                                                                                |
| `npm run lint`                                         | PASS after correcting a new test callback.                                                                                                                                                                                                                                      |
| `php artisan migrate:fresh --seed`                     | PASS in isolated SQLite/array test configuration; Stage 7 rollback and re-migration also PASS.                                                                                                                                                                                  |
| `php artisan test`                                     | PASS: 55 tests, 386 assertions, no reported warnings.                                                                                                                                                                                                                           |
| `npm run test`                                         | PASS: 18 test files, 192 tests.                                                                                                                                                                                                                                                 |
| `npm run typecheck`                                    | PASS after correcting the TypeScript tuple callback.                                                                                                                                                                                                                            |
| `npm run calculators:manifest`                         | PASS; schema 1.3.0 regenerated.                                                                                                                                                                                                                                                 |
| `npm run calculators:validate`                         | PASS: 5 definitions, 5 formulas, 8 rules, 30 fixtures.                                                                                                                                                                                                                          |
| `php artisan calculators:validate`                     | PASS using isolated SQLite/array configuration: same 5/5/8/30, plus 4 published CMS calculators. The first invocation without the test database environment failed because local MySQL/PDO was unavailable; it was rerun successfully with the explicit isolated configuration. |
| `npm run build`                                        | PASS: 53 transformed modules; generated `public/build` remains ignored.                                                                                                                                                                                                         |
| `composer audit --no-interaction`                      | PASS: no security advisories. The initial sandboxed network attempt could not reach Packagist; the authorized network retry passed.                                                                                                                                             |
| `npm audit --audit-level=high`                         | PASS: 0 vulnerabilities.                                                                                                                                                                                                                                                        |
| `/up`, `/health`, four calculator routes, sitemap      | HTTP 200 in the isolated local SQLite/array environment; `/health` is **not** a MySQL/Redis claim.                                                                                                                                                                              |
| Cookie-less private GET / CSRF-less project POST       | 404 with no private name / 419 respectively.                                                                                                                                                                                                                                    |
| MySQL, Redis, Docker and gitleaks                      | NOT VERIFIED locally. At initial handoff, no remote CI run had occurred; the separately authorized closeout must obtain a fully green final run before tagging.                                                                                                                 |

The first authorized closeout CI run, `35820028419`, reached MySQL 8.4 and exposed an overlong automatically generated index identifier in the Stage 7 migration. No tag was created. The migration now gives that unchanged composite index an explicit MySQL-safe name; the complete local gate and a new full CI run are required before tagging.

The final `git diff --check`, prohibitions scan, and tracked-artifact scan are reported with the final handoff review; no commit, push, or tag was created.

## 7. Acceptance gate

| Item                                                                                               | Result and evidence                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1–4 Data model, anonymous use, hashed owner secret, cross-owner denial                             | PASS — migration/models, 404 feature and cookie-less HTTP checks.                                                                                                                                          |
| 5 Four prototype Add actions                                                                       | PASS — all four exercised in a real browser.                                                                                                                                                               |
| 6 Two-prototype end-to-end journey                                                                 | PASS for Flooring Box + Drywall Screw through shopping, print, cookie-isolated share and revoke.                                                                                                           |
| 7 Add/edit/remove/reorder                                                                          | PASS — feature suite plus browser rename, keyboard reorder and disposable deletion.                                                                                                                        |
| 8–13 Restore, no silent recalculation, compare, explicit confirmation, history, version provenance | PASS — browser comparison and snapshot tests.                                                                                                                                                              |
| 14–17 Compatible/incompatible lines, provenance, package optimization                              | PASS — two-source browser merge, four-source nonmerge, TypeScript and PHP tests.                                                                                                                           |
| 18–20 Minor-unit cost, mixed currencies, missing price                                             | PASS — tests and browser priced/unpriced roll-ups.                                                                                                                                                         |
| 21 Print                                                                                           | PASS — browser print route and content/security feature checks.                                                                                                                                            |
| 22–26 Read-only share, hash-only secret, fragment/clean URL, revocation, old-session denial        | PASS — recipient used a separate cookie origin with no owner cookie; direct project access was 404, clean share was read-only, and both the established session and original link failed after revocation. |
| 27–30 Privacy, no analytics payload, TypeScript ownership, no PHP formula duplication              | PASS — middleware, sitemap, route/code and bundle inspection.                                                                                                                                              |
| 31 Stage 0–6 regression                                                                            | PASS in local PHP/TypeScript suites, 30 unchanged golden fixtures, build and catalog validation; remote CI still pending separate Git authorization.                                                       |
| 32 Required browser widths                                                                         | PASS for width/overflow, key flows, screenshots, cookie-isolated recipient flow and empty console logs.                                                                                                    |
| 33 Stage 8 not started                                                                             | PASS — no additional calculator, Stage 8 route, formula, definition or fixture.                                                                                                                            |

All 33 local acceptance items have supporting evidence. Formal Git closeout still requires separate product-owner authorization and a green remote CI run.

## 8. UI evidence

See `docs/evidence/stage-7-browser-evidence.md` and seven sanitized screenshots: `project-360.jpg`, `project-768.jpg`, `project-1024.jpg`, `project-1440.jpg`, `comparison-360.jpg`, `compatible-merge-1024.jpg`, and `isolated-share-1280.jpg`. The four project screenshots show the two-prototype journey plus Fence/Paver Add smoke and the priced/unpriced shopping state. The final-bundle comparison and merge screenshots show the updated UI after final code changes. The isolated-share screenshot shows the clean read-only recipient URL without a secret. The final-bundle project index was rechecked at 360/768/1024/1440 px with document widths 345/753/1009/1425 px; console error/warning logs were empty. No screenshot contains a raw owner/share secret.

## 9. Known limitations and risks

- The available browser did not expose a native incognito-window control. The recipient test instead used a distinct browser cookie origin (`localhost` versus owner `127.0.0.1`), directly demonstrated owner-route denial, and exercised share exchange and revocation end to end. This is equivalent for owner-cookie isolation but should not be mislabeled as a native incognito window.
- Local MySQL, Redis, Docker and gitleaks were unavailable; the later authorized closeout must rely on remote CI without weakening `/health` or security checks.
- Anonymous projects cannot be recovered if the owner cookie is cleared. No ordinary user account/restore workflow exists in Stage 7.
- Project and shopping payloads are owner-controlled estimates, not verified supplier orders. Confirm product identity, specification, package size, currency and current price before purchase.
- Source-controlled calculator manifest 1.3.0 must be regenerated whenever calculator adapter source changes; the Stage 7 run did regenerate and validate it.
- At initial handoff generation, GitHub Actions had not run on the uncommitted changes. This report does not pre-claim remote green status or formal Stage 7 closeout; the final commit, CI run, and tag outcome will be reported after they exist.

## 10. Prohibitions check

No Stage 8 calculator, route, formula or fixture; no ordinary user registration/login; no public project gallery; no new third-party analytics, merchant, payment or deployment integration; no database executable formulas, `eval`, or PHP/Blade calculator/package/money implementation. The four existing formula semantics and 30 golden fixtures were preserved. No tracked `.env`, secret, production data, vendor, `node_modules`, `public/build`, temporary SQLite database, or machine-specific absolute path is included. The ephemeral local PHP extension configuration is removed before handoff. No destructive Git operation, force push, commit, push, or tag was performed.

## 11. Next recommended action

The product owner approved the local Stage 7 result and separately authorized Git closeout. Commit and push the complete Stage 7 changes, wait for green GitHub Actions including MySQL, Redis, gitleaks and health checks, and only then create `stage-7-complete`. Report the actual final commit, CI, and tag outcome after completion. Do not start Stage 8 without explicit approval.

WAITING FOR PRODUCT-OWNER APPROVAL BEFORE ENTERING STAGE 8.
