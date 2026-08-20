# Stage 0 Mandatory Handoff Report

## 1. Stage and status

- **CURRENT_STAGE:** Stage 0 — Foundation and executable skeleton
- **Status:** Complete
- **Recovery closeout date:** 2026-08-20
- **Branch:** `main`
- **Verified source commit:** `01d5e70c516bfe3a23c4c45015206d2be42a0f38`
- **Branch relationship at recovery start:** `main...origin/main`, clean worktree
- **Closeout scope:** Recover repository guidance, recreate this evidence-based handoff, rerun Stage 0 acceptance, and establish the Stage 0 Git checkpoint. Stage 1 was not authorized or started during this closeout.

## 2. Outcome

The repository provides a production-shaped Laravel 13 and strict TypeScript foundation for the future home-improvement calculator product. It installs from lock files, migrates and seeds, passes PHP and frontend quality gates, builds production assets, and exposes only the Stage 0 public shell plus operational health endpoints. The public shell is server-rendered, progressively enhanced with Alpine.js, and responsive at the required 360, 768, 1024, and 1440 px widths. Custom error pages and controlled liveness/readiness responses are present. No calculator formula or calculator page is exposed.

Stage 0 guidance is now recoverable from the repository root through `AGENTS.md`, and ADR-001 through ADR-004 remain accepted and unchanged.

## 3. Files changed

### Created for documentation recovery

- `AGENTS.md` — repository-wide authority, stage gates, real commands, architecture, test, security, Git, and completion rules.
- `docs/handoffs/stage-0-handoff.md` — this 11-section Mandatory Handoff Report.

### Refreshed acceptance evidence

- `docs/evidence/stage-0-home-360.png`
- `docs/evidence/stage-0-home-768.png`
- `docs/evidence/stage-0-home-1024.png`
- `docs/evidence/stage-0-home-1440.png`
- `docs/evidence/stage-0-error-404-360.png`

### Existing Stage 0 implementation reviewed, not changed during recovery

- Laravel application bootstrap, routes, health controller, configuration, migrations, seeders, Blade layouts/pages, Tailwind styles, Alpine/TypeScript bootstrap, PHPUnit/Vitest tests, Composer/npm definitions, CI workflow, README, conventions, and ADR-001 through ADR-004.

No files were deleted. No Stage 0 application code, dependency lock file, migration, configuration, or test was changed during documentation recovery.

## 4. Database changes

No migrations, tables, columns, indexes, seeders, or factories were added or modified during this recovery.

The existing three Laravel baseline migrations were rerun successfully:

- `0001_01_01_000000_create_users_table.php`
- `0001_01_01_000001_create_cache_table.php`
- `0001_01_01_000002_create_jobs_table.php`

`migrate:fresh` intentionally drops and recreates the selected database. Local recovery used the explicitly isolated, Git-ignored Stage 0 SQLite acceptance database; the clean-clone verification used an in-memory SQLite database. The successful GitHub Actions run independently executed the same migration and seeding flow against its disposable MySQL 8.4 service. No committed or production data was used. Rollback behavior remains Laravel's migration rollback/drop behavior as implemented by the existing migrations.

## 5. Architecture and key decisions

- The locked stack remains Laravel 13/PHP 8.4, MySQL 8.4 LTS, Redis, Blade SSR, Tailwind CSS 4, Alpine.js, Vite, strict TypeScript, PHPUnit, and Vitest.
- Laravel continues to own routing, SSR, persistence, content/SEO boundaries, authorization, and operations. The future TypeScript Calculator Core remains the single calculation source of truth.
- The public brand and origin remain configuration-driven through `APP_NAME` and `APP_URL`.
- Stage gating is now explicit in root `AGENTS.md`: one approved stage at a time, evidence-based completion, no automatic advancement, and stage-specific validation commands only when their functionality exists.
- `calculators:validate` is correctly identified as a Stage 1 command and `seo:validate` as a Stage 9 command; neither is represented as Stage 0 functionality.
- No new ADR was required. Existing ADR status:
    - ADR-001 — Laravel SSR with a browser TypeScript calculation engine: **Accepted**.
    - ADR-002 — SI base units for internal physical quantities: **Accepted**.
    - ADR-003 — Database-owned content and code-owned formulas: **Accepted**.
    - ADR-004 — Immutable, versioned calculation snapshots: **Accepted**.

## 6. Commands and verification results

All PASS statements below are based on commands executed during this closeout or on the identified GitHub Actions run. Initial environment/sandbox failures are included rather than hidden.

### Runtime and repository inspection

- `git status --short --branch` — **PASS**; started on clean `main...origin/main` at `01d5e70`.
- `git log`, `git show`, `git diff`, `git ls-files`, and `php artisan route:list --except-vendor` — **PASS**; Stage 0 history and tracked scope reviewed. Application routes are `/` and `/health`; Laravel supplies `/up`. No calculator route is registered.
- `php --version` — **PASS**; PHP 8.4.24.
- `node --version` — **PASS**; Node.js 24.19.0.
- `npm --version` — **PASS**; npm 11.17.0.
- Composer 2.10.2 was available as an existing local PHAR but was not on PATH. An ignored temporary PHP configuration loaded the required extensions for Windows CLI verification; no machine path was committed.

### Dependency installation

- `composer install --no-interaction --prefer-dist --no-progress` — **PASS** after loading required PHP extensions. The existing worktree required no dependency changes. A separate clean clone installed 110 locked Composer packages successfully. An initial clean-clone attempt was denied package-archive writes by the sandbox and passed when rerun through the approved unsandboxed execution path.
- `npm ci` — **PASS** in both the worktree and clean clone; 202 packages installed, 203 audited, 0 vulnerabilities.

### Environment initialization and migration

- `copy .env.example .env` and `php artisan key:generate` — **PASS** in the temporary clean clone, matching README first-time setup. The ignored temporary `.env` was not committed.
- `php artisan migrate:fresh --seed` — **PASS** against the isolated local acceptance database and again in the clean clone against in-memory SQLite; 3 migrations completed and seeding completed. The first local SQLite attempt lacked the `pdo_sqlite` extension, and the first clean-clone attempt intentionally demonstrated that skipping README environment initialization triggers Laravel's production safety prompt; both were corrected and rerun successfully.
- GitHub Actions also ran `php artisan migrate:fresh --seed --force` successfully against MySQL 8.4.

### Formatting, linting, tests, typecheck, and build

- `composer format:check` — **PASS**; Laravel Pint returned `passed` in the worktree and clean clone. The first Windows attempt exposed the unloaded `mbstring` extension and passed after the ignored temporary PHP configuration was used.
- `php artisan test` — **PASS** in the worktree and clean clone: **8 tests, 20 assertions**.
- `npm run format:check` — **PASS** in the worktree and clean clone; all checked files matched Prettier style.
- `npm run lint` — **PASS** in the worktree and clean clone; ESLint completed with zero warnings/errors.
- `npm run typecheck` — **PASS** in the worktree and clean clone; strict `tsc --noEmit` completed without errors.
- `npm run test` — **PASS** in the worktree and clean clone: **1 test file, 1 test passed**. The sandbox initially blocked Vite child-process creation with `EPERM`; the approved unsandboxed reruns passed.
- `npm run build` — **PASS** in the worktree and clean clone; Vite transformed 5 modules and generated the manifest, a 24.97 kB CSS asset (6.22 kB gzip), and a 52.91 kB JavaScript asset (18.68 kB gzip). The approved unsandboxed rerun was required for Windows native-module support.

### Dependency, secret, path, and generated-file checks

- `composer audit --no-interaction` — **PASS** after approved network access; no security vulnerability advisories found.
- `npm audit --audit-level=high` — **PASS**; 0 vulnerabilities.
- GitHub Actions `gitleaks/gitleaks-action@v2` — **PASS** on the verified source commit.
- Focused `rg` scans for private-key markers, common token forms, password assignments, and machine-specific home-directory paths — **PASS**; no findings in committable files.
- `git check-ignore` and `git ls-files` checks — **PASS**; `.env`, the temporary `.codex` PHP configuration, `vendor`, `node_modules`, `public/build`, and local SQLite data are ignored and not tracked.

### Clean clone and CI

- `git clone --no-hardlinks --branch main --single-branch <local-repository> <temporary-directory>` — **PASS** in a verified temporary directory. After documented environment initialization, installation, migration, formatting, linting, tests, typecheck, npm audit, and build, `git status --short --branch`, `git diff --exit-code`, and the untracked-file check were clean. Composer audit was run against the identical lock file in the primary worktree.
- GitHub Actions workflow `CI`, run `32337677487`, source `01d5e70`, job `quality` — **PASS** on 2026-08-20. All steps succeeded, including MySQL 8.4 and Redis service startup, checkout, gitleaks, PHP/Node setup, Composer/npm installs, migrations, formatting, PHPUnit, Prettier, ESLint, typecheck, Vitest, Vite build, and both dependency audits.

### HTTP and browser/render checks

- Local server smoke check with isolated SQLite and array cache/session — **PASS**.
- `GET /up` — **PASS**, HTTP 200.
- `GET /health` — **PASS**, HTTP 200 with `{"status":"ok","checks":{"application":"ok","database":"ok","cache":"ok"}}`.
- In-app browser inspection at 360, 768, 1024, and 1440 px — **PASS**; H1 and footer present, assets loaded, no browser console errors, and no horizontal overflow at any required width.
- `GET /this-page-does-not-exist` — **PASS**; custom 404 shell rendered at 360 px. Feature tests independently assert the 404 status and safe error content.

### Stage-specific commands not run

- `php artisan calculators:validate` — **Not applicable to Stage 0**; the command is required and implemented in Stage 1.
- `php artisan seo:validate` — **Not applicable to Stage 0**; the command is required and implemented in Stage 9.

## 7. Acceptance gate

### Required Stage 0 deliverables

| Requirement                                                                                    | Result | Evidence                                                                                                                       |
| ---------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Bootstrap Laravel 13/PHP 8.4 project                                                           | PASS   | Composer lock installs Laravel 13; PHP 8.4.24 verification and application tests pass.                                         |
| Configure MySQL, Redis, Blade, Tailwind 4, Alpine, TypeScript, and Vite                        | PASS   | Repository configuration and lock files reviewed; CI passes with MySQL 8.4 and Redis 7.4; SSR shell and built assets verified. |
| Establish conventions, `.env.example`, formatting, linting, PHPUnit, Vitest, and CI            | PASS   | Files exist; all relevant commands pass locally and in CI. Root `AGENTS.md` now restores repository-wide guidance.             |
| Create public layout, header/footer, design tokens, error pages, `/up`, and `/health` skeleton | PASS   | PHPUnit, HTTP probes, DOM inspection, and refreshed screenshots verify each item.                                              |
| Add ADR-001 through ADR-004                                                                    | PASS   | All four ADRs exist with `Status: Accepted`.                                                                                   |
| Add placeholder routes only for home and health                                                | PASS   | Route inspection and feature tests show no calculator route or private storage route; `/up` is framework-provided.             |

### Stage 0 acceptance gate

| Acceptance item                                                                        | Result | Evidence                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean clone can install, migrate, test, typecheck, and build using documented commands | PASS   | Temporary clean clone completed locked Composer/npm installs, README initialization, 3 migrations plus seeding, 8 PHP tests/20 assertions, strict typecheck, 1 Vitest test, and Vite build; final clone status was clean. |
| CI passes                                                                              | PASS   | GitHub Actions run `32337677487` completed successfully with every quality step green on `01d5e70`.                                                                                                                       |
| No secrets or machine-specific absolute paths are committed                            | PASS   | Gitleaks passed in CI; focused local scans reported no findings; prohibited generated/local files are ignored and untracked.                                                                                              |
| Responsive shell works at 360, 768, 1024, and 1440 px                                  | PASS   | Fresh browser screenshots and computed layout checks show visible content, expected single/two/three-column transitions, 44 px navigation target height, and no horizontal overflow at all four widths.                   |

## 8. UI evidence

Public paths verified:

- `/` — SSR public foundation shell.
- `/up` — HTTP 200 liveness response.
- `/health` — HTTP 200 controlled readiness JSON.
- `/this-page-does-not-exist` — custom safe 404 shell.

Responsive evidence:

| Viewport   | Layout evidence                                                                                                 | Screenshot                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 360 × 900  | Single-column hero and principles; H1/footer visible; no horizontal overflow; primary nav target is 44 px high. | [stage-0-home-360.png](../evidence/stage-0-home-360.png)   |
| 768 × 900  | Two-column hero and three-column principles activate at the defined breakpoint; no horizontal overflow.         | [stage-0-home-768.png](../evidence/stage-0-home-768.png)   |
| 1024 × 900 | Expanded two-column hero and three-column principles; no horizontal overflow.                                   | [stage-0-home-1024.png](../evidence/stage-0-home-1024.png) |
| 1440 × 900 | Shell respects its 76 rem content maximum; no horizontal overflow.                                              | [stage-0-home-1440.png](../evidence/stage-0-home-1440.png) |

The mobile error layout is captured in [stage-0-error-404-360.png](../evidence/stage-0-error-404-360.png). Browser console error inspection on the successful home-page load returned no errors.

## 9. Known limitations and risks

- The Windows verification host had no active PHP configuration and did not expose Composer on PATH. An ignored temporary PHP configuration and an existing Composer PHAR were used to load the repository-required extensions and execute the real scripts. This is an environment setup issue; README already lists the required PHP extensions and Composer 2.
- Docker, local MySQL, and local Redis services were unavailable on this host. Local destructive migration/readiness checks therefore used explicitly isolated SQLite and array-backed services. The identified successful CI run provides independent MySQL 8.4 and Redis 7.4 evidence.
- Direct in-app-browser navigation from `/up` to `/health` was blocked by the browser client. `/health` was instead verified through an independent HTTP request, exact PHPUnit assertions, and the successful CI suite; its status and body are verified, not assumed.
- The verified source CI run predates the documentation-recovery commit. The recovery diff contains documentation and refreshed PNG evidence only; final formatting, secret/path, and diff checks must remain green before commit, and the pushed closeout commit's CI result must be checked before the tag is considered fully published.

No current Stage 0 product or code blocker remains.

## 10. Prohibitions check

- No production calculator formula, formula plugin, calculator definition, or calculator page was implemented.
- No CMS, project estimator, bulk SEO content/page generation, admin package, analytics, advertising, affiliate, or deployment behavior was added.
- Laravel/Blade SSR, Alpine progressive enhancement, Tailwind, Vite, TypeScript, PHPUnit, and Vitest were not replaced or weakened.
- No formula was added to PHP, Blade, Alpine, a controller, or a database expression.
- No executable database formula, `eval`, dynamic function compilation, fabricated source, price, density, coverage, review, author, credential, brand, domain, or provider was introduced.
- No user/production data, secret, token, `.env`, local database, machine-specific path, `vendor`, `node_modules`, or build output is included in the closeout diff.
- No test or assertion was removed, weakened, skipped, or suppressed.
- No unrelated file was edited or discarded. No destructive Git command or force push was used.
- Stage 1 was not started.

## 11. Next recommended action

Stage 0 has passed its required deliverables and acceptance gate. Establish the authorized Git checkpoint, then wait for a new explicit product-owner approval before beginning **Stage 1 — Universal Calculator Engine Core**. This report recommends Stage 1 but does not authorize or start it.

WAITING FOR PRODUCT-OWNER APPROVAL BEFORE ENTERING STAGE 1.

Stage 0 APPROVED FOR ADVANCEMENT.
