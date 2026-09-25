# Stage 10 browser and performance evidence

## Test context

- Date: 2026-09-24 through 2026-09-25 (Asia/Shanghai)
- Worktree: final uncommitted Stage 10 code; baseline commit `98e0d2adbdd5afac603cef4e50ef4ada928ef496`
- Browser: Codex in-app Chromium 153 for the responsive matrix; Google Chrome 153.0.8010.53 for the controlled performance runs
- Application: PHP 8.4.24 built-in server, seeded disposable SQLite database, production Vite build
- Feature states: default disabled/global kill switch and local-only mock analytics/affiliate/ads
- Network/CPU: the responsive matrix and supplemental baseline were local/unthrottled; the final performance matrix used CDP-controlled normal-4G throughput and 4× CPU slowdown as specified below
- Privacy: synthetic project name and measurements only; no credentials, cookies, tokens, sessions, private account data, or proxy settings are present in screenshots

## Responsive and interaction matrix

| Viewport    | Route and scenario                            | Evidence and result                                                                                                                                                                                                                                                                                                              |
| ----------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 360 × 800   | `/__dev/monetization-preview`                 | First-visit consent visible; equal Accept/Reject controls measured 122 × 72 px; Reject hid affiliate/ad; Privacy choices reopened and focused Accept; Accept revealed only local mocks; mock affiliate click stayed on the page, incremented one allowlisted event, and stated that no request was made. No horizontal overflow. |
| 768 × 900   | Fence Post Spacing                            | Empty submit produced a focused error summary and field-level `aria-invalid`; valid calculation rendered a live estimate; Imperial-to-Metric converted `40 ft` to `12.192` and `8 ft` to `2.4384`; mock event sequence covered view/start/failure/start/success/unit change. No horizontal overflow.                             |
| 1024 × 900  | Calculator → Project → shopping → print/share | Added a synthetic result to a synthetic Project, generated a shopping-list version, opened the print route, and created a read-only test link. Project and print had no ad/affiliate modules; print was `noindex, nofollow, noarchive`. No token was captured in evidence. No horizontal overflow.                               |
| 1440 × 1000 | Flooring Box and commercial placement         | A 120 ft² example with 10% allowance and 20 ft²/package returned 7 packages. The 180 px local ad mock followed both form and primary result in document order. No external script and no horizontal overflow.                                                                                                                    |

Keyboard checks covered Tab-reachable consent controls, visible focus, re-opening Privacy choices, and focus transfer to the error summary. The 360 px controls exceed the practical 44 × 44 px target. Console collection after the complete mock matrix and after the default-disabled calculation returned zero errors and zero warnings.

Default-disabled verification used `THIRD_PARTY_KILL_SWITCH=true` and all three modes disabled. The consent panel and manage control stayed hidden, no ad or affiliate node rendered, no external script existed, no mock event count appeared, and a 24 ft / 8 ft fence calculation still returned four posts.

The final post-build browser recheck used the local mock adapter on Paver Base. Opening the first advanced purchasing disclosure increased the mock count from zero to one for `advanced_options_opened`. A Ctrl-click on the related guide increased it from one to two for `guide_clicked`, using only the stable target key `estimate_paver_gravel_base_materials`; the destination guide exposed `related_calculator_clicked` with stable target key `paver_base`. Both pages returned 200 and their final console logs contained zero errors and zero warnings.

The server response was also inspected without executing calculator JavaScript: title, H1, description, how-to content, method, assumptions, warnings, provenance, related navigation, canonical, and form labels were present in SSR HTML. The available browser controller did not expose a JavaScript-disable context switch; this source-level no-JavaScript check is backed by feature tests rather than claimed as a separate browser-engine mode. Query-state noindex was rechecked by feature tests and the public-cache query bypass.

## Supplemental unthrottled baseline

The local evidence observer ran at 360 × 800 after `networkidle` plus 500 ms. The table records browser LCP and CLS plus end-to-end tool wall time. No page loaded a third-party script, stylesheet, or image and no page overflowed horizontally.

| Page                                  | LCP (ms) |    CLS | Wall proxy (ms) |
| ------------------------------------- | -------: | -----: | --------------: |
| Launch home                           |     1056 | 0.0000 |            1677 |
| Fence hub                             |      784 | 0.0000 |            1349 |
| Fence measurement guide               |      716 | 0.0000 |            1278 |
| Fence Post Spacing                    |      740 | 0.0413 |            1319 |
| Flooring Box                          |      788 | 0.0413 |            1349 |
| Drywall Screw                         |      692 | 0.0612 |            1259 |
| Paver Base                            |      732 | 0.0612 |            1304 |
| Fence Post Concrete (Stage 8 generic) |      692 | 0.0262 |            1276 |
| Project index                         |      632 | 0.0000 |            1224 |

All local unthrottled LCP values were below the 2500 ms lab target and all CLS values were below 0.1. This one-run table is retained only as a supplemental local baseline; it is not the Stage 10 performance acceptance evidence.

## Controlled normal-4G and CPU-throttled lab evidence

The repeatable collector is `scripts/collect-performance-evidence.mjs`; its raw per-run and aggregate output is `docs/evidence/stage-10-performance-results.json`. Exact profile:

- Chrome 153.0.8010.53, native DevTools Protocol through Node.js built-ins;
- viewport 360 × 800 CSS px, device scale factor 2, mobile emulation enabled;
- CPU slowdown 4×;
- downstream 1,600,000 bits/s, upstream 750,000 bits/s, 150 ms CDP latency, `cellular4g` connection type;
- cold cache: a fresh temporary browser profile and process for each scenario, with network cache cleared and disabled before every page run;
- five runs per scenario; median and nearest-rank lab p75;
- local loopback origin remained local, so this is controlled lab evidence rather than production RUM or field Core Web Vitals.

| Scenario                       | LCP median / p75 (ms) | CLS median / p75 | Bytes p75 | JS / CSS requests | Third-party | Console error / warning | Overflow |
| ------------------------------ | --------------------: | ---------------: | --------: | ----------------: | ----------: | ----------------------: | -------: |
| Launch home, disabled          |           1996 / 2020 |            0 / 0 |   154,123 |             2 / 1 |           0 |                   0 / 0 |        0 |
| Fence hub, disabled            |           1920 / 1924 |            0 / 0 |   150,814 |             2 / 1 |           0 |                   0 / 0 |        0 |
| Fence guide, disabled          |           1872 / 1892 |            0 / 0 |   152,705 |             2 / 1 |           0 |                   0 / 0 |        0 |
| Fence Post Spacing, disabled   |           1872 / 1920 |  0.0413 / 0.0413 |   306,915 |            17 / 1 |           0 |                   0 / 0 |        0 |
| Flooring Box, disabled         |           1960 / 1984 |  0.0413 / 0.0413 |   302,816 |            18 / 1 |           0 |                   0 / 0 |        0 |
| Drywall Screw, disabled        |           1860 / 1972 |  0.0613 / 0.0613 |   310,770 |            18 / 1 |           0 |                   0 / 0 |        0 |
| Paver Base, disabled           |           1924 / 2028 |  0.0613 / 0.0613 |   314,537 |            18 / 1 |           0 |                   0 / 0 |        0 |
| Flooring Waste, disabled       |           1964 / 1972 |  0.0750 / 0.0750 |   233,151 |            12 / 1 |           0 |                   0 / 0 |        0 |
| Project index, disabled        |           1568 / 1584 |            0 / 0 |   145,627 |             2 / 1 |           0 |                   0 / 0 |        0 |
| Fence Post Spacing, local mock |           1852 / 1872 |  0.0413 / 0.0413 |   307,220 |            17 / 1 |           0 |                   0 / 0 |        0 |
| Flooring Box, local mock       |           1856 / 1924 |  0.0413 / 0.0413 |   303,121 |            18 / 1 |           0 |                   0 / 0 |        0 |
| Drywall Screw, local mock      |           1856 / 1880 |  0.0613 / 0.0613 |   311,075 |            18 / 1 |           0 |                   0 / 0 |        0 |
| Paver Base, local mock         |           1852 / 1856 |  0.0613 / 0.0613 |   314,842 |            18 / 1 |           0 |                   0 / 0 |        0 |

All 65 document responses were HTTP 200. All 13 scenario p75 values passed LCP ≤ 2500 ms and CLS ≤ 0.1. Every calculator mounted in all five runs; all runs had zero third-party requests, console errors, console warnings, and horizontal overflow. The mock state enabled only local mock commercial components with pre-granted test consent and made no external request.

The real interaction used the Stage 8 Flooring Waste calculator with gross area 120 ft² and an explicit 10% allowance. Committed field values prepare the deterministic TypeScript execution for the exact unit-system/input signature; the result remains hidden until the user activates **Calculate estimate**, and any signature mismatch recalculates synchronously. Across five runs, result DOM completion was 10.5 ms median / 13.2 ms lab p75, and the next-paint interaction proxy was 45.4 ms median / 52.6 ms lab p75. The calculation succeeded 5/5 times. Event Timing returned no qualifying entry (`0 ms`), so the next-paint duration is the reported lab proxy.

**INP NOT VERIFIED.** The interaction value is a controlled lab proxy, not real INP, production RUM, or a field p75 claim.

Final production build validation recorded:

- initial JavaScript: 4,909 gzip bytes;
- initial CSS: 13,453 gzip bytes;
- largest lazy chunk: 18,481 gzip bytes (deferred Alpine runtime);
- dynamic entries: 9;
- Blade image elements: 0;
- bundled `@font-face` rules: 0;
- runtime external asset references: 0.

Public cache evidence with the file cache used a never-before-requested hub: first request `MISS`, second request `HIT`, stable ETag, and `public, max-age=0, s-maxage=300, stale-while-revalidate=60`. A query-bearing state returned `BYPASS` and `private, no-store`. Model updates advanced the cache generation in automated tests.

## Screenshots

- `docs/evidence/stage-10/consent-commercial-preview-360.png`
- `docs/evidence/stage-10/calculator-events-768.png`
- `docs/evidence/stage-10/project-funnel-1024.png`
- `docs/evidence/stage-10/calculator-commercial-placement-1440.png`

The screenshots are full-page, contain synthetic data only, and were visually inspected after capture.
