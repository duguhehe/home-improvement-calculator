# Privacy Fence Calculator

- Definition: `privacy_fence@1.0.0`
- Formula family: `linear_equal_spacing_v1@1.0.0`
- Sources: internal layout documentation and QUIKRETE volume/yield planning, retrieved 2026-09-23.

Whole bays are `ceil(run / maximum post spacing)` and posts are bays plus one. Panel mode uses one panel per bay; picket mode uses the explicit picket width and gap. Rails equal bays times rails per bay. Concrete is posts times the explicit per-post volume. Posts, infill, rails, and concrete remain separate shopping lines; only the infill package/cost is optionally rounded by this binding.

The result is not a structural, wind, footing, utility, permit, or property-line design.
