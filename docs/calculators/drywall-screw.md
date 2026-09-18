# Drywall Screw Calculator

## Identity and scope

- Calculator key: `drywall_screw`
- Public route: `/drywall/drywall-screw-calculator/`
- Definition version: `1.0.0`
- Formula plugin: `fastener_grid_v1@1.0.0`
- Rule schema: `1.0.0`

This calculator estimates drywall screw quantity for wall, ceiling, or combined wall-and-ceiling surfaces. It is a planning estimate, not a code-compliance determination, tested-assembly approval, engineering opinion, or guarantee.

## Versioned sourced presets

Both published presets are code-owned plain data in `resources/js/calculator/rules/drywall-fastening.ts`. The TypeScript schema validator checks every seed before the formula uses it. The seed contains no expression, callback, or executable formula.

| Rule key                        | Rule version | Installation | Framing applicability  | Field spacing | Edge spacing | Source             |
| ------------------------------- | ------------ | ------------ | ---------------------- | ------------- | ------------ | ------------------ |
| `usg_j371_wall_single_layer`    | `1.0.0`      | Wall         | Wood, up to 24 in o.c. | 16 in         | 16 in        | USG J371/rev. 9-15 |
| `usg_j371_ceiling_single_layer` | `1.0.0`      | Ceiling      | Wood, up to 16 in o.c. | 12 in         | 12 in        | USG J371/rev. 9-15 |

Source: USG Corporation, _USG Sheetrock Brand Installation and Finishing Guide_, J371/rev. 9-15, “Frame Spacing for Single-Layer Application” table and “Screw Attachment” section. Official URL: <https://www.usg.com/content/dam/USG_Marketing_Communications/united_states/product_promotional_materials/finished_assets/sheetrock-gypsum-panels-installation-guide-en-J371.pdf>. Retrieved 2026-09-14. No effective date is claimed because the document does not state one.

J371 provides one maximum screw spacing by wall or ceiling location rather than separate field and edge values. The estimator therefore uses the same sourced maximum for both field and edge rows and discloses that modeling assumption. The presets are restricted to 1/2 in or 5/8 in, single-layer, mechanically screw-attached USG gypsum panels over applicable wood framing. They do not cover fire-rated, acoustically tested, shear, adhesive, resilient-channel, wet-area, multi-layer, or proprietary assemblies.

Custom wall and ceiling rules use the versioned `1.0.0` custom-input schema. Their framing, field, edge, thickness, and layer values come only from the user and are labeled unverified. Custom rules do not inherit the USG citation.

## Inputs and normalization

All lengths and areas normalize to SI before formula execution. Imperial surface dimensions require explicit feet/inches syntax; sheet and spacing controls carry visible inch units. Metric sheet and spacing controls use millimetres. Unit switching converts physical values.

The definition supports:

- wall, ceiling, and combined modes;
- rectangular surface dimensions or total surface area;
- rectangular openings or a total opening area;
- standard and nonstandard sheet length/width;
- 1/2 in and 5/8 in sheet thickness for preset applicability checks;
- wood, steel, or other framing type;
- wall and ceiling framing spacing;
- independently configurable custom field and edge spacing;
- one to five whole layers;
- explicit 0–100% screw allowance;
- optional positive whole screws per package;
- optional decimal package price and three-letter currency code.

Sourced presets reject unsupported framing, layers, thicknesses, and installation types. Fire-rated, tested, and special assemblies are rejected. A custom rule is required for multi-layer estimates, and the result warns that layer-specific patterns must be verified independently.

## Layout and grid policy

The formula uses a deterministic full-sheet estimator:

1. Add included area and subtract openings. Openings equal to or greater than included area fail.
2. In dimensions mode, distribute the remaining area proportionally across entered rectangles and round each separate surface up to whole sheets. This preserves the fact that separate surfaces cannot automatically reuse every cut.
3. In total-area mode, round net area up to whole sheets. Rows, columns, and joint topology cannot be recovered, so the result retains every estimated sheet's separate edge-fastener rows and warns about reduced precision.
4. Treat sheet length as the framing-line direction and place framing lines across sheet width. The endpoint-safe interval policy rounds an exact ratio to the exact whole interval before adding both boundary lines.
5. Count long-edge positions using edge spacing, then count short-edge positions at every framing line. The four corner coordinates occur in both paths, so they are removed once per sheet before unique edge fasteners are reported.
6. Count field positions along interior framing lines, excluding the two positions already counted on the sheet ends.
7. For dimensions mode, place active sheets row by row within the surface width and report long- and short-joint topology. A shared framing member does not merge the two adjacent panel-edge rows: each row is offset from its own panel edge and remains a separate set of fasteners.
8. The shared-joint adjustment may remove only a fastener proven to be the same physical coordinate in more than one counting path. Ordinary adjacent sheets have zero shared-joint adjustment in this model. Multiply unique edge and field counts by the whole layer count to obtain screws before allowance.
9. Apply only the user-entered allowance and round the result up to a whole screw.
10. If package size is present, round required screws up to whole packages. If price and currency are also present, multiply whole packages by integer minor-unit price.

Floating-point exact boundaries use the shared relative `1e-12` package/ratio tolerance. This prevents an exactly divisible physical quantity expressed in converted SI units from producing an extra sheet or package.

## Results and provenance

The result contract exposes:

- net drywall area and estimated whole sheets;
- framing-line instances;
- unique edge fasteners and field fasteners;
- shared-joint same-coordinate adjustment, which is zero for ordinary adjacent panel joints;
- screws before allowance, allowance quantity, and required screws;
- optional package count and optional minor-unit-safe cost;
- a drywall screw shopping-list line;
- per-surface wall/ceiling method steps;
- assumptions, warnings, formula version, selected rule version, publisher, source type, jurisdiction, citation, URL, retrieval date, and limitations.

Combined mode resolves, calculates, and reports wall and ceiling rules separately before summing. It never averages the two spacing rules.

## Validation and safety bounds

The schema and formula reject empty, malformed, ambiguous, non-finite, zero, negative, unsafe, or out-of-range dimensions; openings that remove all included area; unsupported unit or selection values; sheet width unable to form a framing interval; non-whole or out-of-range layers; non-whole package quantities; invalid money precision; missing price/currency/package combinations; wrong installation preset; unsupported framing; sourced multi-layer use; and special/tested assemblies.

Errors retain field paths for the focusable browser summary, inline message, `aria-invalid`, and `aria-describedby` association. The formula does not access DOM, HTML, network, storage, Laravel globals, Alpine state, analytics, `eval`, or dynamic functions.

## Fixtures

Ten golden fixtures cover sourced wall, sourced ceiling, combined mode, nonstandard sheet size, custom multiple layers, openings, retention of both panel-edge rows at shared joints, Imperial/Metric equivalence, package rounding, and optional minor-unit cost. Additional unit and formula tests cover 1 × 1, 1 × 2, 2 × 1, and 2 × 2 layouts; long and short joints; same-coordinate corner deduplication; rule-schema failures; source/version omissions; framing/field/edge changes; total-area policy; invalid geometry; wrong-rule application; special assemblies; and numeric boundary states.
