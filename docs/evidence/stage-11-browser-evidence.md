# Stage 11 browser evidence

Browser evidence status: PASS

## Test context

- Date: 2026-09-25 (Asia/Shanghai)
- Worktree: uncommitted Stage 11 release-candidate changes based on `6fbd5136d0585e3d3dcc5f16019c517bc972800e`
- Browser: Codex in-app Chromium 153
- Application: PHP 8.4.24 built-in server, production Vite assets, disposable seeded SQLite database, array cache for the default-state health check
- Feature states: default global kill switch with analytics, affiliate, ads, and ingestion disabled; a second local-only mock process was used only for consent behavior
- Privacy: all Project and admin data was synthetic and disposable. No credential, cookie, CSRF value, owner/share secret, local path, or proxy detail is retained here.

## Responsive and interaction matrix

| Viewport    | Surface and scenario                                                          | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 360 × 800   | Home, primary navigation, skip link, consent, Fence Post Spacing              | Canonical and H1 were correct; no page overflow; first Tab focused the visible skip link with a solid outline. Default fail-closed state hid consent and commercial controls and loaded no external script. The local mock consent panel had 122 × 72 px Accept/Reject controls; Reject hid both mock modules, Privacy choices reopened the region and focused Accept, and Accept showed only local mocks. An empty calculator submission focused its alert summary and linked both invalid fields through `aria-describedby`; a valid 24 ft / 8 ft calculation returned four posts. Visible calculator buttons measured 47–48 px high. |
| 768 × 900   | Fence hub, fence guide, Calculator → Project, shopping workflow               | Hub and guide returned the intended canonical/H1 and had no overflow. A calculated Fence Post Spacing result created a synthetic anonymous Project, then the Project was renamed. The shopping workflow generated a versioned snapshot/review state. Project content remained `noindex, nofollow, noarchive`.                                                                                                                                                                                                                                                                                                                           |
| 1024 × 900  | Project print/share and admin authentication                                  | Print rendered the synthetic result with no ad/affiliate nodes and remained `noindex, nofollow, noarchive`. Creating a read-only share created exactly one hash-backed record; reloading exposed the Revoke control without exposing the secret in evidence. Invalid admin credentials focused the alert summary; the temporary publisher then authenticated and reached the protected CMS dashboard.                                                                                                                                                                                                                                   |
| 1440 × 1000 | Admin aggregate analytics; representative formula families; all launch routes | Admin analytics rendered its privacy explanation, filters, aggregate table, and zero-data ratios without overflow. Fence Post Spacing, Flooring Box, Drywall Screw, Paver Base, and Fence Post Concrete performed real calculations. All 20 public calculator routes exposed the correct calculator key, H1, canonical, no external script, and no page-level overflow.                                                                                                                                                                                                                                                                 |

No keyboard trap or hidden focused control was observed. The responsive checks used keyboard focus for the skip link, calculator validation, consent reopening, and admin validation. Color was not the only error signal: text, alert semantics, `aria-invalid`, and descriptions were present. Browser console collection returned zero errors and zero warnings in the default, mock-consent, Project, admin, representative calculation, and 20-route runs.

## Representative calculation results

- Fence Post Spacing: 24 ft with an 8 ft maximum returned four posts and three intervals.
- Flooring Box: 10 ft × 12 ft, 10% allowance, 20 ft² per box, and USD 39.98 returned 132 ft² required, seven boxes, 140 ft² purchased, and USD 279.86.
- Drywall Screw: 12 ft × 8 ft sourced wall preset returned three sheets, 54 edge plus 30 field fasteners, zero shared-framing deduction, 93 screws after allowance, and one package. The UI retained both joint-side rows.
- Paver Base: 100 ft² with confirmed 4 in base and 1 in bedding depths returned separate compacted, loose, waste, and purchase quantities for both layers.
- Fence Post Concrete: four 12 in × 24 in holes with 4 in posts and explicit inputs returned 6.144 ft³ required and 13 packages at the supplied yield.

## Twenty-route smoke inventory

The final route loop verified these mount keys: `deck_footing`, `deck_joist`, `deck_screw`, `gravel_driveway`, `ceiling_drywall`, `drywall_mud`, `drywall_screw`, `drywall_tape`, `fence_picket_spacing`, `fence_post_concrete`, `fence_post_spacing`, `privacy_fence`, `flooring_box`, `flooring_waste`, `underlayment`, `insulation_bags`, `paver_base`, `paver_sand`, `tile_box`, and `tile_grout`.

All 20 returned their intended trailing-slash canonical, matching H1, and calculator key. Formula correctness is additionally covered by the 79 immutable golden fixtures and the independent 20-calculator review in `stage-11-formula-spot-check.md`.

## Security, SSR, print, and share observations

- `/`, `/up`, and `/health` returned 200 in the disposable local environment.
- Public responses included nonce-based CSP, clickjacking protection, MIME sniffing protection, cross-origin policies, permissions policy, and strict referrer policy.
- Project responses used `no-store, private`, `no-referrer`, and `noindex, nofollow, noarchive`; admin used no-store and noindex.
- Raw server responses contained useful H1, editorial method, assumptions, warnings, provenance, and form labels before calculator JavaScript execution.
- The share secret was never copied into evidence. The final browser-created Project, share, session, and test administrator disappeared when the disposable database and session artifacts were removed.

## Limitations

Chrome and Edge binaries exist on the host, but neither was exposed to the current controlled browser interface; a fresh final-state cross-browser run is therefore **NOT VERIFIED**. Chromium 153 supplied the full required viewport matrix. Chrome 153 had already supplied the Stage 10 controlled performance matrix, but that earlier result is not mislabeled as a final Stage 11 cross-browser run. The product owner and release QA must require final Chrome/Edge smoke before Stage 12 production traffic.

MySQL, Redis, Docker, and gitleaks were unavailable locally. `/health` therefore proves the application contract with disposable SQLite/array dependencies, not the production service stack. Those service and secret-scanner checks remain mandatory for a later authorized closeout CI.
