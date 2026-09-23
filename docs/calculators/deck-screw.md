# Deck Screw Calculator

- Definition: `deck_screw@1.0.0`
- Formula family: `fastener_grid_v1@1.0.0`
- Source: Simpson Strong-Tie, _Deck Construction and Fastening Tips_, retrieved 2026-09-23.

Board rows are rounded up from deck width divided by actual board face width plus gap. Support lines are whole intervals along deck length plus both boundary lines. Crossings multiply rows by support lines. Required screws are `ceil(crossings × explicit screws per crossing × (1 + allowance / 100))`. Optional screw packages round up and cost uses minor units.

The orthogonal model does not select fastener type, corrosion class, proprietary system, diagonal-layout rules, or structural connections. Follow the selected board and fastener manufacturer.
