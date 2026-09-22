# Stage 6 browser evidence

Date: 2026-09-20

Browser: Chromium 153 in the Codex in-app browser. The application was served locally with a temporary SQLite database, array cache, and file-backed session. These were process-only QA overrides; no environment file or runtime database was added to the repository.

## Administration flows

- The `/admin/login` page rendered `noindex, nofollow, noarchive` metadata and matching `X-Robots-Tag`, plus `no-store, private` cache policy.
- A separately provisioned local publisher account completed login and session redirect to the CMS dashboard. The dashboard reported four published calculators and showed append-only audit events.
- All required navigation surfaces were visible: categories, calculators, guides, sources, rule sets, materials, packages, internal links, redirects, and audit log.
- At 360 × 900 CSS px, the dashboard and calculator editor had no horizontal document overflow. The calculator editor exposed 20 labeled fields, 27 controls, three relationship multi-selects, preview, publication actions, and at least 44 × 44 CSS-pixel practical targets after the final wordmark/breadcrumb adjustment.
- Authenticated preview displayed an editorial-preview banner, `noindex, nofollow, noarchive`, the canonical public URL, CMS content, and the `fence_post_spacing` TypeScript mount.
- A local draft material was created and then edited at 768 × 900. Both success states were visible; the final form had no horizontal overflow.
- The Fence Post Spacing record was unpublished through the CMS, its public route returned the SSR 404 page, then it was republished through the validated workflow and the public calculator returned successfully. Audit events were generated.
- Sign out invalidated the authenticated flow and returned to the noindex admin login page.

## Public CMS-driven pages

- 360 × 900: Fence Post Spacing loaded `linear_equal_spacing_v1`, useful CMS SSR method/provenance content, a trailing-slash canonical, and its interactive form. Final inspection found no practical target below 44 × 44 CSS px and no horizontal overflow.
- 768 × 900: Flooring Box loaded `coverage_package_v1`, CMS-authored “From net area to whole boxes” SSR content, its clean canonical, and its interactive form without horizontal overflow.
- 1024 × 900: Drywall Screw loaded `fastener_grid_v1`, USG J371 source/version content, corrected separate joint-side fastening-row language, and its interactive form without horizontal overflow.
- 1440 × 900: Paver Base loaded `layer_volume_v1`, Belgard source content, explicit compaction-method limitation text, and its interactive form without horizontal overflow.
- Browser console inspection returned no errors or warnings for the four recorded public-page scenarios.
- Full-page visual captures were inspected during the acceptance session at every required viewport; this evidence record preserves the exact scenarios and observable results.

## Operational endpoints

- `/up`: HTTP 200.
- `/health`: HTTP 200 with `application`, `database`, and `cache` all `ok` under the documented local QA overrides.
- `/sitemap.xml`: only published, indexable calculator records were present; an unpublished calculator disappeared until republished.

## Final responsive recheck — 2026-09-21

After the final production build, a fresh temporary SQLite seed and local PHP server were used to inspect the four published pages again in Chromium 153. The database used for this recheck was removed and its server stopped; no administrator credential was created for this recheck. The admin editor's newly added destructive-action confirmation controls were checked by a PHP feature test; the post-change authenticated editor was not reopened in the browser.

| Viewport (CSS px) | Route                                   | Observed calculator key | Horizontal document width | Visible result                                   |
| ----------------- | --------------------------------------- | ----------------------- | ------------------------- | ------------------------------------------------ |
| 360 × 900         | `/fence/fence-post-spacing-calculator/` | `fence_post_spacing`    | 345 px                    | Styled form and CMS-authored method rendered     |
| 768 × 900         | `/flooring/flooring-box-calculator/`    | `flooring_box`          | 753 px                    | Styled form and editorial intro rendered         |
| 1024 × 900        | `/drywall/drywall-screw-calculator/`    | `drywall_screw`         | 1009 px                   | Styled form and USG J371 source content rendered |
| 1440 × 900        | `/pavers/paver-base-calculator/`        | `paver_base`            | 1425 px                   | Styled form and Belgard source content rendered  |

The 360 px unauthenticated `/admin/login` page remained noindex and had no horizontal overflow (360 px document width). Browser console inspection on the final Paver Base page returned no warnings or errors. The responsive viewport override was reset after inspection. `/up`, `/health`, `/sitemap.xml`, and `/admin/login` each returned HTTP 200; `/health` reported application/database/cache `ok` under SQLite/array overrides, and the sitemap had exactly four `<loc>` entries. This does **not** verify MySQL or Redis.

## Final browser evidence correction — 2026-09-21

**Worktree:** `main` remained at the Stage 5 peeled baseline `23980a09f0fdcd53f6fe7143c5910227a04ba8c2`, matching `origin/main`. Stage 6 implementation was uncommitted. This correction added only browser evidence, screenshots, and handoff updates; no Stage 7 code, commit, push, CI run, or tag was created. Chromium in the Codex in-app browser used a newly seeded disposable SQLite database, array cache, file session, and a temporary publisher account. No real account or production credential was used. Screenshots were reviewed for sensitive content before retention.

| Viewport          | Route and role                                                                                          | Browser actions and observed result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | HTTP/security/isolation                                                                                                                                                                                                                                                   | Console and overflow                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 360 × 900 CSS px  | `/admin/login`, anonymous; `/admin/categories/5/edit` and `/preview`, temporary publisher               | Signed in through the real form; created a disposable category draft; a bad key produced the `Correct the following` alert and field-specific `aria-invalid`/`aria-describedby`; restored the key and previewed escaped structured text. Keyboard Tab reached a visibly focused skip link. Inputs and buttons were at least 44 px high; confirmation checkbox labels provided 44 px targets.                                                                                                                                                                                                       | Login and category preview returned 200 with `X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: no-store, max-age=0, private`; preview banner identified `Status: draft`. After sign-out, navigating to preview redirected to login, without draft content. | No error/warning. Login and preview document widths were 360 px; editor width was 345 px, all within the 360 px viewport.              |
| 768 × 900 CSS px  | `/admin/guides/1/edit` and `/preview`, temporary publisher                                              | Created a disposable guide draft, rendered section/list content, and confirmed literal `<em>` text was escaped rather than inserted as an element. Unchecked Archive was blocked by required form validation; checking then unchecking and leaving the editor kept draft state. Correctly checked Archive changed the disposable guide to archived and produced an append-only `archive` audit event. A separate authenticated local HTTP request using `confirm=0` against the disposable category was rejected with `The confirm field must be accepted.` and left the category draft unchanged. | Guide preview returned 200 with the same noindex/no-store headers and draft banner. After sign-out its preview redirected to login. No public guide/category page was created.                                                                                            | No error/warning; guide preview document width 768 px.                                                                                 |
| 1024 × 900 CSS px | `/admin/calculators/1/edit`, temporary publisher; Fence public route and `/sitemap.xml`, anonymous HTTP | Withdrew the disposable-database Fence record: public route changed 200 → 404 and sitemap entry disappeared. Saved a deliberately mismatched formula version, attempted publication, and received a version/manifest error summary without partial publication. Restored `1.0.0`, published, and confirmed public route and sitemap entry returned. Audit recorded the transitions.                                                                                                                                                                                                                | Restored public route returned 200 with its trailing-slash canonical; `/sitemap.xml` returned 200.                                                                                                                                                                        | No error/warning; editor document width 1009 px within 1024 px.                                                                        |
| 1440 × 900 CSS px | Four formal calculator routes, anonymous                                                                | Fence: 24 ft / 8 ft produced 4 posts. Flooring: 12 × 10 ft, 10% waste, 20 ft²/box produced 7 boxes. Drywall: 8 × 4 ft wall, sourced preset, 0% allowance produced 28 screws and displayed USG source and estimate warning. Paver: 10 × 10 ft patio, both confirmed layers, multiplier 1, 0% waste produced separate aggregate/bedding quantities. All four displayed CMS-authored SSR editorial content, the correct `data-calculator-key`, a matching trailing-slash canonical path, and a visible computed result.                                                                               | Each route returned HTTP 200. The canonical host came from local `APP_URL` (`localhost:8000`), while QA requests used `127.0.0.1`; canonical **paths** matched each route.                                                                                                | `tab.dev.logs({levels:['error','warn','warning']})` returned `[]` for each calculator. Each document width was 1425 px within 1440 px. |

`/up` and `/health` returned HTTP 200 on this disposable SQLite/array setup. This is **not** MySQL/Redis verification. The browser viewport override was reset after the checks.

Retained, visually reviewed PNGs (no password, token, cookie, session, CSRF value, proxy data, local absolute path, or private account detail visible):

- `docs/evidence/stage-6/admin-category-preview-360.png`
- `docs/evidence/stage-6/admin-guide-preview-768.png`
- `docs/evidence/stage-6/calculator-publication-1024.png`
- `docs/evidence/stage-6/public-fence-1440.png`
- `docs/evidence/stage-6/public-flooring-1440.png`
- `docs/evidence/stage-6/public-drywall-1440.png`
- `docs/evidence/stage-6/public-paver-1440.png`

The 360 px category image is an actual viewport capture; an initially attempted full-page capture distorted its narrow layout and was replaced before retention. The live viewport and computed element boxes showed the correct 328 px content width. The final browser pass is evidence for the local UI gate, not for remote CI, MySQL, Redis, Docker, or gitleaks.
