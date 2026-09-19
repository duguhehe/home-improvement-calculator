# Paver Base Calculator

## Identity

- Calculator key: `paver_base`
- Public route: `/pavers/paver-base-calculator/`
- Definition: `paver_base@1.0.0`
- Formula: `layer_volume_v1@1.0.0`
- Rule schema: `paver layer rule@1.0.0`
- Cross-section renderer: `paver_base_cross_section_v1`

## Scope

The calculator estimates rectangular-project material quantities for two independently enabled layers: aggregate base and bedding. It supports multiple included rectangles, full-depth rectangular exclusions, Imperial and Metric inputs, explicit compacted depth, a user-supplied loose-volume multiplier, waste, optional purchase/loose bulk density, bulk or package purchasing, and optional cost.

The result is a material estimate, not a structural or pavement design. It does not model subgrade bearing capacity, settlement, frost, drainage, slopes, excavation, geotextile, edge restraint, permeable systems, traffic loading, or material gradation.

## Compaction convention

`loose_volume_multiplier` is a dimensionless volume ratio and must be at least `1.00`:

- `1.00` means no added loose volume.
- `1.15` means loose volume is 115% of compacted design volume.

The calculator never interprets 95% Standard Proctor, relative compaction, or another field density target as 5% volume loss, `1.05`, or `1 / 0.95`. Reference profiles intentionally contain no loose-volume multiplier. The user must enter a supplier- or site-confirmed multiplier, or explicitly enter `1.00` and accept the warning that no extra compaction/handling volume was added.

## Formula and calculation order

All normalized calculation values use SI base units.

For the project:

```text
net_area = sum(included_rectangle_areas) - sum(excluded_rectangle_areas)
```

For each enabled material layer independently:

```text
compacted_volume = net_area × compacted_depth
loose_volume = compacted_volume × loose_volume_multiplier
waste_quantity = loose_volume × waste_rate
purchase_volume = loose_volume + waste_quantity
```

When a matching purchase/loose bulk density is supplied:

```text
purchase_mass = purchase_volume × purchase_bulk_density
```

For volume packages:

```text
package_count = safeCeil(purchase_volume / volume_per_package)
```

For mass packages:

```text
package_count = safeCeil(purchase_mass / mass_per_package)
```

Bulk cost converts purchase volume or purchase mass to the explicitly selected price unit before multiplying by the integer-minor-unit price. Package cost multiplies the whole package count by the integer-minor-unit package price. Exact-boundary tolerance is inherited from the shared purchasing engine, so an exact package boundary does not add a package and a genuine excess rounds up.

## Density basis

Density is optional and never invented. The only supported basis is `purchase_loose_bulk`: the density must describe the same loose/purchase state represented by `purchase_volume`. A compacted, particle, saturated, or unknown density is not silently accepted. Mass-based purchasing fails when density is absent or has an incompatible basis.

## Purchase models

Each layer selects one independent model:

- volume estimate only;
- bulk priced by volume;
- bulk priced by mass, requiring density;
- package capacity by volume;
- package capacity by mass, requiring density.

Aggregate base and bedding remain separate shopping-list lines. Package capacity and prices are user-supplied. Missing package capacity omits package count; missing price omits cost. If only some enabled layers have prices, the total is explicitly a partial cost. Different currencies are not combined.

## Sourced references

Two reference-only data records are code-owned and schema-validated before use:

| Rule                                       | Version | Application                                | Recorded depth                      | Source                                                                  |
| ------------------------------------------ | ------- | ------------------------------------------ | ----------------------------------- | ----------------------------------------------------------------------- |
| `belgard_pedestrian_base_4_6in_reference`  | `1.0.0` | Conventional residential patio and walkway | 4–6 in compacted granular aggregate | Belgard, “Paver and Wall Installation Guidelines,” Base section         |
| `belgard_pedestrian_bedding_1in_reference` | `1.0.0` | Conventional residential patio and walkway | At least 1 in bedding sand          | Belgard, “Paver and Wall Installation Guidelines,” Bedding Sand section |

- Publisher: Belgard
- Source type: manufacturer installation guidance
- Source URL: <https://www.belgard.com/plan-design/installation-beyond/installation/>
- Retrieved: 2026-09-18
- Jurisdiction/scope: United States; Belgard residential installation guidance

The source states that base depth is influenced by soil and application. These references are not universal defaults, do not apply to custom/other or driveway mode in this calculator, and require the user to see and confirm the final depth. Driveways, weak subgrade, freeze–thaw conditions, permeable paving, commercial use, and heavy loads require project-specific design. No effective/publication date, density, loose-volume multiplier, waste rate, package capacity, or price is invented.

Custom base and bedding rules use `user_supplied` provenance and remain separately identified and unverified.

## Validation and warnings

The definition and formula reject malformed, empty, non-finite, zero, negative, or unsafe geometry; exclusions that consume the included area; invalid depth, multiplier, waste, density, package capacity, money, units, or currency; missing final-depth confirmation; unknown schema/rule versions; rule/layer or rule/application mismatches; and mass-based purchasing without a matching density.

Caution warnings cover `1.00` loose-volume multipliers, unusually high waste, unusual layer depths, custom inputs, driveway/custom applications, and site-specific soil, drainage, frost, loading, permeable-system, supplier, manufacturer, and local requirements. Warnings do not alter user input.

## Result and visualization boundary

The formula returns metrics, per-layer shopping-list data, warnings, assumptions, provenance, and a typed cross-section view model. The browser renderer draws the enabled layer stack from that view model and does not recalculate quantities. The visual is labeled “not to scale” and includes a text layer list with confirmed depths.

## Golden fixtures

Ten Stage 5 fixtures cover a sourced pedestrian profile, custom application, multiple areas, exclusions, aggregate base only, bedding only, two-layer output, explicit compaction and waste, density/mass, exact and rounded package purchasing, optional cost, and Imperial/Metric equivalence. Additional unit tests cover invalid and boundary states, rule schema integrity, partial cost, shopping-list output, and the complete definition-to-renderer pipeline.
