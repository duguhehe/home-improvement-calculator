# Fence Picket Spacing Calculator

- Definition: `fence_picket_spacing@1.0.0`
- Formula family: `linear_equal_spacing_v1@1.0.0`
- Source: versioned internal geometry documentation; all dimensions and maximum gaps are explicit inputs.

The binding chooses the least whole picket count that fills the clear run while keeping equal gaps no greater than the entered maximum: `count = ceil((run + maximum gap) / (picket width + maximum gap))`. Remaining clear space is divided across `count − 1` gaps. Negative-gap layouts are rejected. Optional packages round up.

Verify opening restrictions, product dimensions, fence design, and local safety requirements.
