# Stage 9 browser evidence

## Test context

- Date: 2026-09-24
- Browser: Codex in-app Chromium browser
- Application: final Stage 9 working-tree code served on `127.0.0.1:8020`
- Data: disposable SQLite database populated by `php artisan migrate:fresh --seed`; no production data or credentials
- JavaScript: final production Vite bundle
- Git baseline: `5bcb42160838b505dc430fae419b72b44e06b0d8` (`stage-8-complete`); Stage 9 changes uncommitted
- Console: zero browser `error`, `warn`, or `warning` entries after the final 31-URL crawl

## Launch-surface crawl

All 31 public indexable URLs were loaded in a real browser at 360 px: the home page, 20 calculators, five category hubs, and five guides. Every page passed the following checks:

- a non-empty title and exactly one H1;
- a unique trailing-slash canonical URL matching the loaded URL;
- an index/follow robots directive;
- one serialized JSON-LD graph;
- a meta description longer than 50 characters;
- at least 500 rendered text characters; and
- no positive horizontal overflow.

The crawl returned `31` URLs, `0` failures, a minimum rendered body length of `2,088` characters, and a maximum overflow of `0` CSS pixels. The final console query returned `0` errors and `0` warnings.

## Responsive and interaction matrix

| Viewport | Route/state                                         | Result                                                                                                                                                                       |
| -------: | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|   360 px | `/fence/`                                           | PASS — hub title, breadcrumb, four calculator cards, guide link, source-safe caution content, 44 px navigation targets, and no horizontal overflow                           |
|   768 px | `/guides/how-to-calculate-flooring-and-tile-waste/` | PASS — three-level breadcrumb, structured measurement content, accessible diagram, worked example, five related calculators, and no horizontal overflow                      |
|  1024 px | `/flooring/flooring-box-calculator/`                | PASS — real calculation produced 120 ft² net, 132 ft² required, 7 boxes, 140 ft² purchased, 20 ft² surplus, and USD 279.93; related links and Project action remained usable |
|  1440 px | `/`                                                 | PASS — five hubs, five guides, 20-calculator launch directory, WebSite structured data, complete navigation, and no horizontal overflow                                      |

Keyboard verification at 360 px passed: the first Tab focused the visible-on-focus `Skip to content` link, and Enter moved focus to `main#main-content`. The mobile navigation and calculator controls remain keyboard-operable, and primary navigation targets measured at least 44 CSS pixels.

The query-bearing calculator URL `/fence/fence-post-spacing-calculator/?length=20` rendered `noindex, follow`, kept the clean trailing-slash canonical, retained one H1, and had no horizontal overflow. The clean canonical URL remains indexable.

The Flooring Box interaction used real browser controls and the production TypeScript calculation path. The displayed result, method, assumptions, formula provenance, shopping quantity, and optional minor-unit-safe cost were present without a console error or warning.

## Endpoint and SSR checks

The final local server returned:

| Endpoint       | HTTP | Content type/result                       |
| -------------- | ---: | ----------------------------------------- |
| `/up`          |  200 | Laravel liveness page                     |
| `/health`      |  200 | application/database/cache JSON status    |
| `/robots.txt`  |  200 | plain text robots policy                  |
| `/sitemap.xml` |  200 | XML containing exactly the 31 launch URLs |

Hub, guide, home, and calculator snapshots contained useful server-rendered titles, breadcrumbs, measurement guidance, methods, assumptions, limitations, warnings, and internal links before any calculator interaction. Automated feature tests also verify the rendered sitemap, robots policy, private-route noindex behavior, redirect outcomes, and escaped structured content.

The in-app browser blocks its built-in XML viewer for the local sitemap, so the sitemap endpoint was verified through the local HTTP response, feature tests, and `seo:validate`; this limitation was not represented as a browser XML-view PASS.

## Screenshot index

The screenshots contain no passwords, tokens, cookies, sessions, CSRF values, proxy details, machine paths, or personal account data.

- `stage-9/fence-hub-360.png` — mobile category hub, navigation, breadcrumb, and calculator directory
- `stage-9/flooring-guide-768.png` — guide hierarchy and structured measurement content
- `stage-9/flooring-calculator-result-1024.png` — calculated result, method, assumptions, provenance, and Project action
- `stage-9/launch-home-1440.png` — desktop launch home and primary navigation

## Result

The final Stage 9 code state passed the required 360/768/1024/1440 browser scenarios, the complete 31-URL mobile crawl, keyboard/focus, query noindex, canonical, structured-data, SSR, console, and overflow checks. Four sanitized screenshots are retained as repository evidence.
