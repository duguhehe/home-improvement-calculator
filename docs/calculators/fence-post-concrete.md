# Fence Post Concrete Calculator

- Definition: `fence_post_concrete@1.0.0`
- Formula family: `layer_volume_v1@1.0.0`
- Source: QUIKRETE Concrete Calculator, retrieved 2026-09-23; package yield remains an explicit exact-product input.

For each cylindrical hole, gross volume is `π × (hole diameter / 2)² × depth`. Cylindrical post displacement uses the same depth and the post radius. Required concrete is `(gross hole volume − post displacement) × hole count × (1 + allowance / 100)`. A post diameter at least as large as the hole is rejected. Optional packages are `ceil(required volume / entered package yield)`; optional money uses integer minor units.

This is a material estimate, not footing, frost, wind, soil, utility, or structural design.
