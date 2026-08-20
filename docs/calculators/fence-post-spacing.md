# Fence Post Spacing Calculator

## Identity and route

- Calculator key: `fence_post_spacing`
- Definition version: `1.0.0`
- Formula: `linear_equal_spacing_v1` version `1.0.0`
- Public route: `/fence/fence-post-spacing-calculator/`
- Internal physical unit: metre

## Inputs

- Imperial or Metric unit system.
- One to twenty straight fence-run segments.
- A positive maximum spacing selected by the user.
- Whether terminal end posts should be included in the total; enabled by default.
- For segments after the first, an optional shared-start flag indicating one physical corner shared with the previous segment.
- Up to ten optional reserved spans per segment, each defined by a start position and width.
- Up to twenty optional fixed intermediate post positions per segment.

Run lengths are accepted from 0.01 m through 10,000 m. Maximum spacing is accepted from 0.1 m through 100 m. Imperial fields use the explicit feet/inches parser; Metric fields use metres. Inputs outside these safety ranges are rejected rather than clamped.

## Formula and layout behavior

For every continuous free span of length `L` and maximum spacing `Smax`:

```text
interval_count = ceil(L / Smax)
actual_spacing = L / interval_count
```

An exact-multiple tolerance prevents binary floating-point representation from adding an unnecessary interval. The tolerance does not permit an actual spacing above the selected maximum.

Reserved spans are clipped to the physical run only with an explicit warning, merged when they overlap, and removed from the free-span layout. Their boundaries are fixed post positions. User-supplied fixed posts split a free span into independently equalized subspans. Ordered post positions are deduplicated with a documented `1e-9` relative layout tolerance.

Each segment contains its start and end anchors. When a segment is marked as sharing its start with the previous segment, those two endpoint records count as one physical corner post. Terminal ends, shared corners, and all remaining intermediate/fixed posts are reported separately. Clearing “Include terminal end posts” removes only non-shared terminal ends from the total; shared corners remain counted.

## Precision and warnings

- Counts use `whole_item_up`; all count values emitted by this formula are already nonnegative integers.
- Displayed lengths use `spacing_layout`, currently rounded to the nearest 0.001 display unit.
- The unrounded SI values remain in the result and visualization contracts.
- A reserved span extending beyond its run produces `reserved_span_exceeds_segment`.
- Overlapping reserved spans produce `reserved_spans_overlap` and are treated as one reserved span.
- A fixed post inside a reserved span produces `fixed_post_inside_reserved_span`.
- A fixed post at or beyond a run boundary is rejected with `fixed_position_outside_segment`.

## Provenance and assumptions

The formula version is included in every result. There are no rule-set or material-version references in version 1.0.0 because maximum spacing is supplied by the user and no material coverage, price, code, or manufacturer default is invented.

The layout assumes straight centerline measurements. It is an estimate, not structural, property-line, utility, gate-hardware, or code approval. Users must verify local requirements, site conditions, manufacturers’ instructions, and professional requirements before construction.

## Golden fixtures

- `fence_spacing_imperial_non_exact`: 25 ft run, 8 ft maximum, four intervals, five posts, 6.25 ft actual spacing.
- `fence_spacing_metric_equivalent`: 7.62 m run, 2.4384 m maximum, physically identical result.

Additional automated coverage includes exact multiples, short runs, multiple connected segments, shared corners, reserved gate spans, fixed positions, end-post exclusion, reserved-width warnings, invalid fixed positions, zero, negative, malformed, extreme, boundary, monotonic maximum, and DOM-free execution cases.
