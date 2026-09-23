# Stage 8 browser evidence

## Test context

- Date: 2026-09-23
- Browser: Codex in-app Chromium browser
- Application: final Stage 8 working-tree code served on `127.0.0.1`
- Data: disposable SQLite database populated by `php artisan migrate:fresh --seed`; no production data or credentials
- JavaScript: final production Vite bundle
- Git baseline: `e65fd94b5528a1ef0bb1826b56b129f5b0f63b58`; Stage 8 changes uncommitted
- Console: zero browser `error`, `warn`, or `warning` entries after the final calculator and project flows

## Twenty-page responsive matrix

Every production calculator returned its expected H1, mount key, and unique trailing-slash canonical URL. The document width stayed within the viewport at both 360 px and 1440 px.

| Calculator route                          | 360 px | 1440 px | Canonical/mount |
| ----------------------------------------- | ------ | ------- | --------------- |
| `/fence/fence-post-spacing-calculator/`   | PASS   | PASS    | PASS            |
| `/flooring/flooring-box-calculator/`      | PASS   | PASS    | PASS            |
| `/drywall/drywall-screw-calculator/`      | PASS   | PASS    | PASS            |
| `/pavers/paver-base-calculator/`          | PASS   | PASS    | PASS            |
| `/fence/fence-post-concrete-calculator/`  | PASS   | PASS    | PASS            |
| `/fence/fence-picket-spacing-calculator/` | PASS   | PASS    | PASS            |
| `/fence/privacy-fence-calculator/`        | PASS   | PASS    | PASS            |
| `/deck/deck-screw-calculator/`            | PASS   | PASS    | PASS            |
| `/deck/deck-joist-calculator/`            | PASS   | PASS    | PASS            |
| `/deck/deck-footing-calculator/`          | PASS   | PASS    | PASS            |
| `/drywall/drywall-mud-calculator/`        | PASS   | PASS    | PASS            |
| `/drywall/drywall-tape-calculator/`       | PASS   | PASS    | PASS            |
| `/drywall/ceiling-drywall-calculator/`    | PASS   | PASS    | PASS            |
| `/flooring/flooring-waste-calculator/`    | PASS   | PASS    | PASS            |
| `/flooring/underlayment-calculator/`      | PASS   | PASS    | PASS            |
| `/tile/tile-grout-calculator/`            | PASS   | PASS    | PASS            |
| `/tile/tile-box-calculator/`              | PASS   | PASS    | PASS            |
| `/pavers/paver-sand-calculator/`          | PASS   | PASS    | PASS            |
| `/insulation/insulation-bags-calculator/` | PASS   | PASS    | PASS            |
| `/driveway/gravel-driveway-calculator/`   | PASS   | PASS    | PASS            |

Category representatives were also checked at 768 px and 1024 px: Privacy Fence, Deck Screw, Drywall Mud, Flooring Waste, Tile Grout, Paver Sand, Insulation Bags, and Gravel Driveway. Each rendered the form, source content, expected canonical URL, and no horizontal overflow.

## Calculator interaction matrix

Each of the 16 new calculators was exercised once with an empty submission and once with valid Metric data.

- Empty submissions: PASS. The visible error summary received focus, associated controls used `aria-invalid`, and field messages were exposed through `aria-describedby`.
- Valid submissions: PASS. Every calculator displayed `Estimate ready. This is an estimate.`, a polite result live region, method and assumptions, warnings, provenance, shopping lines where applicable, and Add to Project.
- Unit switch: PASS. Imperial/Metric controls were keyboard-operable and converted physical values instead of reinterpreting digits.
- Conditional purchase UI: PASS. Package and cost results appeared only when their required inputs were supplied.
- Touch targets: PASS. Unit-system labels measured 44 CSS px high; text controls, selects, and the calculate button measured 48 CSS px high at 360 px.
- Console and overflow: PASS for all exercised routes.

## Project integration

Real browser Add/Edit/Recalculate flows passed for one new calculator from each required product group:

| Group                         | Calculator      | Result                                                |
| ----------------------------- | --------------- | ----------------------------------------------------- |
| Fence                         | Privacy Fence   | Added, inputs restored, recalculated comparison shown |
| Deck                          | Deck Screw      | Added, inputs restored, recalculated comparison shown |
| Drywall                       | Drywall Mud     | Added, inputs restored, recalculated comparison shown |
| Flooring/Tile                 | Tile Box        | Added, inputs restored, recalculated comparison shown |
| Landscape/Insulation/Driveway | Gravel Driveway | Added, inputs restored, recalculated comparison shown |

The run exposed an edit-page race in which a very fast calculate action could precede asynchronous snapshot restoration. The Stage 8 generic shell now disables the submit button with `aria-busy="true"` until restoration completes. Final browser revalidation observed the button disabled during loading, enabled after the saved value appeared, and a correct old-versus-candidate comparison after recalculation. No old snapshot was silently replaced.

## SSR and content checks

All 16 new routes contained useful server-rendered purpose, measurement, method, assumption, limitation, provenance, warning, and related-calculator content before calculator interaction. Content was calculator-specific rather than name-swapped filler. Structural and code-sensitive pages used estimate and verification language and did not claim universal compliance or engineering approval.

## Screenshot index

The screenshots are cropped browser viewports and contain no passwords, tokens, cookies, sessions, CSRF values, proxy details, machine paths, or personal account data.

- `stage-8/fence-validation-360.jpg` — mobile validation and field association
- `stage-8/fence-result-360.jpg` — mobile Fence result
- `stage-8/deck-result-1024.jpg` — fastener-grid result, warning, and Add to Project
- `stage-8/drywall-result-768.jpg` — coverage result and Project action
- `stage-8/flooring-result-1024.jpg` — package rounding and shopping line
- `stage-8/tile-result-1440.jpg` — layer-volume method, warning, and Project action
- `stage-8/pavers-result-768.jpg` — compacted/loose material method
- `stage-8/insulation-result-1024.jpg` — product-specific R-value/thickness result
- `stage-8/driveway-result-1440.jpg` — purchase-state volume and safety limitations
- `stage-8/project-comparison-768.jpg` — restored inputs and old-versus-candidate comparison

## Result

The required 360/768/1024/1440 browser matrix, valid and invalid calculator interactions, Project integration smoke tests, canonical/source/warning checks, console inspection, and overflow checks passed in the final Stage 8 code state.
