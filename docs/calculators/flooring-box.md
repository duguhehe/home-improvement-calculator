# Flooring Box Calculator

## Identity

- Calculator key: `flooring_box`
- Public route: `/flooring/flooring-box-calculator/`
- Definition version: `1.0.0`
- Formula: `coverage_package_v1`
- Formula version: `1.0.0`

## Inputs and normalization

All lengths are normalized to metres and all areas to square metres before formula execution.

- `included_areas`: 1–20 rectangles, each with a length and width from 0.01 m through 1,000 m.
- `excluded_areas`: 0–20 optional rectangles using the same range.
- `waste_percentage`: user supplied from 0% through 100%; the calculator supplies no material default.
- `coverage_per_box`: user supplied, greater than or equal to 0.01 m² and no more than 10,000 m².
- `price_per_box`: optional non-negative decimal major-unit amount.
- `currency`: optional three-letter ISO 4217 identifier; required when price is present. No exchange-rate conversion occurs.

Imperial length inputs require explicit feet/inches syntax. Imperial box coverage uses square feet. Metric length and coverage use metres and square metres.

## Formula

For included rectangles `I`, excluded rectangles `E`, waste percentage `W`, and box coverage `B`:

```text
gross_area = sum(length × width for I)
excluded_area = sum(length × width for E)
net_area = gross_area - excluded_area
waste_allowance_area = net_area × W / 100
required_coverage = net_area × (1 + W / 100)
box_count = ceil(required_coverage / B)
purchased_coverage = box_count × B
expected_surplus = purchased_coverage - net_area
```

`net_area` must be positive. Exclusions cannot exceed included area. Package count is a non-negative integer and purchased coverage cannot be below required coverage.

An exact package ratio is recognized within a relative tolerance of `1e-12` to remove binary floating-point noise. The required coverage is snapped to the exact package boundary only inside that tolerance. A deliberate amount above the tolerance buys another box.

## Money

Price text is converted to integer minor units before multiplication. The currency's minor-unit precision is resolved from the runtime's ISO currency formatting data. Extra decimal places, unsupported codes, negative prices, and unsafe integer totals are rejected.

```text
total_cost_minor = box_count × price_per_box_minor
```

No cost metric or estimated shopping-list cost is returned when price is omitted.

## Result contract

Required metrics:

- net floor area;
- waste allowance area;
- required coverage;
- boxes to buy;
- purchased coverage;
- expected surplus.

Optional metric:

- total cost in integer minor units with its user-entered currency identifier.

The deterministic shopping-list line records required coverage, purchased coverage, whole package count, and optional estimated cost. Result provenance identifies `coverage_package_v1@1.0.0`; no rule or material version is claimed because waste, package coverage, price, and currency are user inputs.

## Precision

- Areas: `area_practical`.
- Boxes: `whole_package_up`.
- Percent: `percent_practical`.
- Money: `currency_minor_unit` after exact minor-unit parsing.

## Fixtures

Golden fixtures cover a single Imperial room, its Metric equivalent, multiple rooms with exclusions, exact package coverage, the round-up boundary, and minor-unit-safe cost. Unit tests additionally cover zero waste, multiple exclusions, invalid/empty/extreme input, non-positive net area, omitted price, shopping-list output, money precision, package tolerance, and the full definition-to-renderer pipeline.

## Assumptions and limitations

- Every area is rectangular.
- Measurements use one selected unit system consistently.
- Waste allowance, package coverage, price, and currency are user supplied.
- The estimate does not invent a material recommendation, merchant, live price, exchange rate, pattern allowance, breakage allowance, or building requirement.
- Irregular geometry, angled cuts, pattern repeat, installation direction, damaged material, attic stock, transitions, and return policies may change the real purchase quantity.
