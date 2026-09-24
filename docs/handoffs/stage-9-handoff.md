# Stage 9 Mandatory Handoff Report

## 1. Stage and status

- Stage: **Stage 9 — SEO launch system, hubs, and guides**
- Goal: produce and validate the intentional 30–35 URL launch footprint, including crawl and index behavior.
- Local technical status: **PASS; product-owner approved**
- Baseline: `main` at `5bcb42160838b505dc430fae419b72b44e06b0d8`, matching `origin/main` and the peeled `stage-8-complete` tag with ahead/behind `0/0` before Stage 9 edits.
- Git closeout: separately authorized after local technical acceptance. This report was initially generated while Stage 9 was uncommitted and unpushed and before GitHub Actions ran.
- Push/CI/tag: the final commit, GitHub Actions run, and tag status will be reported in the closeout result. `stage-9-complete` may be created only after the final pushed commit's GitHub Actions workflow passes.
- Stage 10: not started and not authorized.

## 2. Outcome

Stage 9 establishes an intentional 31-URL public index: one launch home page, the locked 20 calculator canonicals, five category hubs, and five substantive measurement guides. All public pages now share SSR metadata, trailing-slash canonical governance, breadcrumbs, Open Graph/Twitter metadata, page-appropriate JSON-LD, and curated internal links.

The five hubs are:

- `/fence/`
- `/deck/`
- `/drywall/`
- `/flooring-tile/`
- `/outdoor-materials/`

The five guides are:

- `/guides/how-to-measure-a-fence-project/`
- `/guides/how-to-estimate-deck-materials/`
- `/guides/how-to-measure-drywall-for-walls-and-ceilings/`
- `/guides/how-to-calculate-flooring-and-tile-waste/`
- `/guides/how-to-estimate-paver-gravel-and-base-materials/`

Indexable pages use `index, follow`. Query-bearing calculator states use `noindex, follow` while retaining the clean canonical. Admin, Project, share, preview, development, health, liveness, error, and utility surfaces remain outside the sitemap and use existing noindex/security boundaries or explicit robots disallow rules as appropriate.

`seo:validate` is deterministic and fail-closed. Its final result is 31 URLs, 20 calculators, five hubs, five guides, 187 active curated links, and 31 structured-data documents.

## 3. Files changed

New application and configuration files:

- `app/Console/Commands/ValidateSeo.php`
- `app/Http/Controllers/CategoryController.php`
- `app/Http/Controllers/GuideController.php`
- `app/Http/Controllers/HomeController.php`
- `app/Http/Controllers/RobotsController.php`
- `app/Services/Seo/SeoLaunchService.php`
- `app/Services/Seo/StructuredDataService.php`
- `config/seo.php`
- `database/migrations/2026_09_23_000001_add_stage_nine_editorial_fields.php`
- `database/seeders/StageNineSeoSeeder.php`
- `resources/views/categories/show.blade.php`
- `resources/views/guides/show.blade.php`
- `resources/views/components/seo/breadcrumbs.blade.php`
- `resources/views/components/seo/structured-data.blade.php`
- `resources/views/errors/410.blade.php`
- `tests/Feature/StageNineSeoLaunchTest.php`

New documentation and evidence:

- `docs/seo/stage-9-launch-system.md`
- `docs/evidence/stage-9-browser-evidence.md`
- four sanitized screenshots in `docs/evidence/stage-9/`
- `docs/handoffs/stage-9-handoff.md`

Modified integration files:

- `.github/workflows/ci.yml`, `README.md`, `bootstrap/app.php`, `routes/web.php`, and `database/seeders/DatabaseSeeder.php`
- public calculator, sitemap, redirect, home, layout, error, structured-content, and admin form controllers/services/views
- `Calculator`, `CalculatorCategory`, and `Guide` models plus `AdminResourceRegistry`
- `resources/css/app.css`
- `tests/Feature/CmsSecurityAndRedirectTest.php` and `tests/Feature/StageEightCalculatorCatalogTest.php`

Deleted files: none. No dependency lockfile, calculator definition, formula, rule, TypeScript fixture, or calculator manifest change is present.

## 4. Database changes

One reversible migration adds seed provenance and editorial review fields:

- categories: `seed_version`, `seed_payload_hash`, `editorially_reviewed_at`, and `editorial_review_note`;
- guides: the same four fields; and
- calculators: `editorially_reviewed_at` and `editorial_review_note`.

`StageNineSeoSeeder` is a versioned code seed (`stage9-seo-1.0.0`). It creates or completes five published launch hubs and five published/indexable guides, assigns the 20 calculators to those hubs, archives three superseded internal category records, and creates the curated relationship graph. Re-running the seed preserves editor-modified hub/guide content and fails on unknown seed/version conflicts rather than overwriting silently.

The final disposable SQLite seed contains five published hubs, five published guides, 20 published calculators, and 187 active internal links. No executable expression, formula, production data, user data, or database dump was added.

## 5. Architecture and key decisions

- **Bounded launch registry:** `config/seo.php` fixes the approved home/hub/guide/calculator grouping and the 30–35 URL constraint. Arbitrary CMS records do not enter the sitemap.
- **CMS/editorial boundary:** CMS records own visible editorial data, publication state, review fields, and curated link identities. Code owns route eligibility, canonical policy, schema assembly, and validation. CMS content remains non-executable.
- **Formula ownership:** no calculator mathematics changed. Strict TypeScript remains the only formula source; PHP and Blade only select and render published content.
- **Internal-link graph:** every calculator has exactly one parent hub, at least two related calculators, a related guide, and a next step. Hubs and guides link back into their workflows. The validator rejects missing targets, non-indexable targets, and orphans.
- **Structured data:** home emits `WebSite`; hubs emit `BreadcrumbList` plus `CollectionPage`/`ItemList`; calculators emit `BreadcrumbList` plus `WebApplication`; guides emit `BreadcrumbList` plus `WebPage`. `Article`, FAQ, Organization, author, rating, review, offer, price, and availability claims are intentionally omitted when verified visible data is unavailable.
- **Canonical/index rules:** indexable paths are lowercase and trailing-slashed except `/`. Query states are noindex. Sitemap entries are generated from the same bounded published registry.
- **Redirect policy:** unknown paths return 404. A 410 is possible only through the explicit empty code-owned `gone_paths` registry. Admin redirects normalize source paths, reject every current indexable canonical as a source, accept only a current indexable canonical destination, preserve that destination's exact trailing-slash form, and reject chains/cycles.
- **Guide quality:** each guide has eight validated structured blocks, including a distinct measurement workflow, an accessible HTML/CSS diagram, a worked example, assumptions, field checks, a caution, and a next step. No copied standards text or hidden numeric recommendation was introduced.
- **SEO integrity:** `seo:validate` checks the locked launch set, route resolution, publication/index state, metadata/H1, trailing slash, canonical/title uniqueness, sitemap parity/exclusions, internal-link coverage/orphans, redirect conflicts/chains/destinations, structured-data serialization and content-derived page graphs, private-path exclusion, and the agreed index count.

## 6. Commands and verification results

Final results:

| Command/check                                               | Result                                                                                    |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `composer format`                                           | PASS using a checksum-verified official temporary Composer PHAR                           |
| `composer format:check`                                     | PASS                                                                                      |
| `npm run format`                                            | PASS                                                                                      |
| `npm run format:check`                                      | PASS                                                                                      |
| `npm run lint`                                              | PASS, zero warnings                                                                       |
| `php artisan migrate:fresh --seed`                          | PASS on disposable SQLite; Stage 0–9 migrations and all code seeds completed              |
| `php artisan test`                                          | PASS — 72 tests, 1,401 assertions                                                         |
| `php artisan test tests/Feature/StageNineSeoLaunchTest.php` | PASS — 11 tests, 633 assertions                                                           |
| `npm run test`                                              | PASS — 19 files, 276 tests                                                                |
| `npm run typecheck`                                         | PASS, strict TypeScript                                                                   |
| `npm run calculators:manifest`                              | PASS; manifest regenerated with no diff                                                   |
| `npm run calculators:validate`                              | PASS — 21 definitions, 5 formulas, 8 rules, 79 fixtures                                   |
| `php artisan calculators:validate`                          | PASS — same code catalog plus 20 published CMS calculators                                |
| `php artisan seo:validate`                                  | PASS — 31 URLs, 20 calculators, 5 hubs, 5 guides, 187 links, 31 structured-data documents |
| `npm run build`                                             | PASS — 56 modules transformed                                                             |
| `composer audit --no-interaction`                           | PASS — no security vulnerability advisories                                               |
| `npm audit --audit-level=high`                              | PASS — 0 vulnerabilities                                                                  |
| `git diff --check`                                          | PASS                                                                                      |

Additional final checks:

- `/up`: HTTP 200.
- `/health`: HTTP 200 with application/database/cache healthy on the disposable SQLite/array-cache setup.
- `/robots.txt`: HTTP 200 plain text.
- `/sitemap.xml`: HTTP 200 XML containing exactly the 31 intended canonical URLs.
- Final real-browser crawl: 31/31 URLs passed; zero missing title/H1/description/canonical/robots/JSON-LD findings, zero broken rendered pages, zero positive horizontal overflow, and zero console errors or warnings.
- Calculator manifest and strict TypeScript registry: synchronized; all 79 golden fixtures remain unchanged and valid.
- Production bundle secret-marker scan, machine-path scan, dynamic-code scan, tracked generated-artifact scan, debug/dead-code review, and Stage 10 scope scan: PASS.

The workstation has no global Composer executable. The official temporary Composer PHAR was verified against the publisher's SHA-256 digest `7a2d379d5b8ffdaa028580ef26494c36d2feef4b178d3dd1473a4dbc5e17c8d6`, used for the repository scripts/audit, and removed. Temporary PHP configuration and SQLite data were removed; production build output remains ignored and untracked.

Local MySQL 8.4, Redis, Docker, and gitleaks: **NOT VERIFIED** because those services/tools are unavailable locally. GitHub Actions: **NOT RUN** because Stage 9 Git closeout is not authorized.

## 7. Acceptance gate

1. PASS — a final browser crawl found no orphan launch page, broken internal link, duplicate canonical, missing title/H1, or indexable thin utility page.
2. PASS — the sitemap contains only the 31 intended published canonical pages and excludes admin, Project, share, preview, development, health, liveness, query, draft, and noindex surfaces.
3. PASS — the indexable footprint is 31, within the agreed 30–35 range.
4. PASS — all five guides contain distinct useful examples, accessible diagrams, measurement workflows, assumptions, cautions, and next steps rather than templated filler.
5. PASS — all 20 approved calculator routes/canonicals and CMS publication records remain present.
6. PASS — all 79 fixtures, Project snapshot/shopping tests, and Stage 0–8 regressions pass.
7. PASS — canonical, robots, sitemap, breadcrumbs, social metadata, and structured data are mutually consistent.
8. PASS — `seo:validate` is deterministic, tested, integrated into CI, and fails closed on catalog/metadata/link/redirect/schema/sitemap drift.
9. PASS — query states remain noindex; no parameter/result, private, admin, Project, share, preview, development, health, or liveness page is indexable or in the sitemap.
10. PASS — TypeScript remains the only formula source; no fifth production formula family or 21st calculator was added.
11. PASS — required 360/768/1024/1440 browser scenarios, keyboard/focus, touch-target, SSR, console, and overflow checks passed.
12. PASS — Stage 10 was not started.

## 8. UI evidence

`docs/evidence/stage-9-browser-evidence.md` records the final real-browser checks:

- all 31 indexable pages crawled at 360 px with metadata, canonical, robots, JSON-LD, content-volume, console, and overflow assertions;
- Fence hub at 360 px;
- Flooring/Tile guide at 768 px;
- a real Flooring Box calculation and related SEO/Project surfaces at 1024 px;
- launch home, five hubs, five guides, navigation, and WebSite schema at 1440 px;
- first-Tab focus and skip-link activation;
- query-state `noindex, follow` with clean canonical;
- SSR content, breadcrumbs, internal links, touch targets, and console checks.

Four sanitized screenshots are retained:

- `docs/evidence/stage-9/fence-hub-360.png`
- `docs/evidence/stage-9/flooring-guide-768.png`
- `docs/evidence/stage-9/flooring-calculator-result-1024.png`
- `docs/evidence/stage-9/launch-home-1440.png`

The in-app browser blocks its local XML viewer for `/sitemap.xml`; the endpoint itself was verified as HTTP 200 through the local HTTP client, feature tests, and exact `seo:validate` parity. This was not represented as a browser XML-view PASS.

## 9. Known limitations and risks

- MySQL 8.4, Redis, Docker service integration, gitleaks, and the final GitHub Actions workflow are not locally verified. They require a separately authorized Git closeout and must not be inferred from the local SQLite/array-cache result.
- The five launch guides and hubs contain product-neutral editorial content with explicit limitations, but final editorial/legal review remains a product-owner responsibility. No fabricated editor or author identity was stored.
- JSON-LD intentionally uses `WebPage` instead of `Article` for guides until a real author/reviewer is available.
- The index registry is deliberately code-bounded. Expanding it requires an approved future stage, code review, content evidence, and a new validation result.
- Screenshots are representative rather than one image per URL; the automated real-browser crawl and evidence log cover the full 31-URL set.
- At initial handoff generation, Stage 9 was uncommitted, unpushed, CI-unverified, and untagged. Git closeout is now separately authorized; the actual final commit, CI, and tag status belongs in the closeout result rather than being predicted here.

## 10. Prohibitions check

- No 21st calculator, fifth production formula family, formula semantic change, or golden-fixture change was introduced.
- No executable formula was added to PHP, Blade, controllers, Alpine, CMS content, or database data.
- No `eval`, dynamic function compilation, SPA/framework replacement, or executable database expression was added.
- No doorway/locality pages, bulk 443-opportunity generation, keyword stuffing, duplicate unit pages, indexed parameters/results, or thin utility pages were added.
- No fabricated FAQ, author, reviewer, rating, review, offer, price, availability, inventory, certification, or compliance claim was added.
- No admin, Project, preview, share, dev, health, or liveness page entered the sitemap.
- No Stage 10 analytics-vendor, advertising, affiliate, consent, monetization, performance, deployment, DNS, Cloudflare, payment, or membership work was added.
- No secret, `.env`, production/user data, database dump, log, machine-specific path, `vendor`, `node_modules`, `public/build`, or temporary runtime file is tracked in the Stage 9 worktree.
- No destructive Git action, commit, push, force push, history rewrite, or `stage-9-complete` tag occurred.

## 11. Next recommended action

Local technical acceptance and Stage 9 Git closeout are product-owner approved. Rerun every final local gate, create and push the normal Stage 9 commit, require a fully green GitHub Actions run including MySQL, Redis, gitleaks, health checks, both validators, audits, and build, and only then create `stage-9-complete`. Report the actual commit, CI, and tag outcome in the closeout result. Do not begin Stage 10 without explicit approval.

WAITING FOR PRODUCT-OWNER APPROVAL BEFORE ENTERING STAGE 10.
