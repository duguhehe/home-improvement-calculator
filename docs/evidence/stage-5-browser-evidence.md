# Stage 5 browser evidence

Date: 2026-09-18

Browser: Chromium 152 in the Codex in-app browser. The page was served locally from the Laravel application with file-backed session/cache overrides because local Redis was unavailable. This override was process-only and did not change repository configuration or `/health` behavior.

## 360 × 900 CSS px

- Empty submission focused `#paver-error-summary` and marked the six invalid geometry/multiplier/waste inputs with `aria-invalid="true"`.
- Valid Imperial case: one 20 ft × 12 ft patio, sourced 4 in base and 1 in bedding references, confirmed depths, base multiplier 1.15 with 5% waste, and bedding multiplier 1.10 with 7% waste.
- Result: 240 ft² net area; base 2.963 yd³ compacted, 3.407 yd³ loose, 3.578 yd³ purchase; bedding 0.741 yd³ compacted, 0.815 yd³ loose, 0.872 yd³ purchase.
- Result displayed the explicit `1.15 ×` and `1.1 ×` multipliers after the dedicated ratio-precision correction.
- The layer cross-section, shopping list, warnings, assumptions, source/version provenance, and formula provenance were visible.
- Document width did not exceed viewport width. Buttons, text inputs, selects, summaries, radio labels, and checkbox labels provided at least an approximately 44 px practical target after the final checkbox-label adjustment.
- A final full-page visual capture was recorded in the Stage 5 acceptance task.

## 768 × 900 CSS px

- Switched the same physical 20 ft × 12 ft case to Metric; the UI converted values to 6.096 m × 3.6576 m, 101.6 mm base, and 25.4 mm bedding rather than reinterpreting digits.
- Added a 1 m × 1 m exclusion. Added 1600 kg/m³ purchase bulk density and USD 0.08/kg bulk-mass pricing for base. Added 20 L packages at USD 6.25 each for bedding.
- Result: 21.3 m² net area; 4180.361 kg base purchase mass and USD 334.43; 32 bedding packages and USD 200.00; combined USD 534.43.
- No invalid fields, horizontal overflow, console errors, or console warnings.
- A full-page visual capture was recorded in the Stage 5 acceptance task.

## 1024 × 900 CSS px

- A driveway with pedestrian sourced references was rejected without fallback; focus moved to the error summary and both rule selectors were marked invalid.
- Selecting explicit custom base and bedding inputs produced an estimate with driveway-design and custom-unverified warnings plus custom provenance.
- Additional runs verified two included rectangles (252 ft² gross), sourced walkway applicability, bedding-only mode, base-plus-bedding mode, bulk-volume pricing, and partial-cost status without inventing a bedding cost.
- No horizontal overflow occurred.

## 1440 × 900 CSS px

- Imperial → Metric → Imperial round-trip retained the same physical values.
- Base-only case used 99.884737 lb/ft³ purchase bulk density, 50 lb mass packages, and USD 8.50 per package.
- Result: 229.24 ft² net area after the converted 1 m² exclusion, 4.608 US ton required, 185 packages, 4.625 US ton purchased, and USD 1,572.50.
- Keyboard Tab navigation moved from the calculate button into the generated result links. The result live region, source link, warning content, cross-section, and shopping list were keyboard reachable.
- No horizontal overflow occurred. A full-page visual capture was recorded in the Stage 5 acceptance task.

## Shared browser checks

- Canonical URL: `/pavers/paver-base-calculator/` with a trailing slash.
- The initial server-rendered response contained useful method, source, assumption, limitation, caution, formula/version, and `<noscript>` content before calculator interaction.
- Browser console: no errors or warnings across the recorded scenarios.
- No claim of structural design, universal compliance, guaranteed quantity, or engineer approval appeared.
