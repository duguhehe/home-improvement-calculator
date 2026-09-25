# Stage 11 formula spot-check evidence

- Date: 2026-09-25
- Scope: one representative, independently reviewed case for each of the 20 public calculators
- Rule: expected values were checked from the documented physical relationship and input values; the calculation implementation and golden-fixture expectations were not edited.
- Result: **20/20 reviewed; no discrepancy found**

| Calculator             | Fixture                                   | Independent check                                                                          | Expected result reviewed                                          |
| ---------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `fence_post_spacing`   | `fence_spacing_imperial_non_exact`        | `ceil(25 / 8) = 4` intervals; `25 / 4 = 6.25 ft`; endpoints yield five posts               | 5 posts; 4 intervals; 6.25 ft maximum actual spacing              |
| `flooring_box`         | `flooring_box_single_room_imperial`       | `10 × 12 = 120 ft²`; `ceil(120 / 20) = 6`                                                  | 120 ft² required; 6 boxes                                         |
| `drywall_screw`        | `drywall_screw_wall_sourced_preset`       | Three 4 × 8 ft sheets cover 96 ft²; sourced wall grid retains both sides of shared framing | 54 edge + 30 field; 0 shared-framing deduction; 84 screws         |
| `paver_base`           | `paver_base_sourced_pedestrian_reference` | 100 ft² × 4 in and × 1 in, converted to SI                                                 | 0.9438948864 m³ base; 0.2359737216 m³ bedding                     |
| `fence_post_concrete`  | `fence-concrete-single-metric`            | Annulus volume `π × (0.2² - 0.1²) × 1`                                                     | 0.0942477796076938 m³; 1 package at matching capacity             |
| `fence_picket_spacing` | `picket-six-equal`                        | Six 1 m members leave 4 m across five gaps                                                 | 6 members; 0.8 m gaps                                             |
| `privacy_fence`        | `privacy-panel-layout`                    | 8 m / 2 m = four bays and five posts; 5 × 20 L concrete                                    | 5 posts; 4 panels; 0.1 m³ concrete                                |
| `deck_screw`           | `deck-screw-grid`                         | 15 board lines × 9 support lines × 2 fasteners × 1.10                                      | 135 crossings; 297 screws; 3 packages of 100                      |
| `deck_joist`           | `deck-joist-exact`                        | Four 1 m intervals require five joists; `5 × 3 × 1.10`                                     | 5 joists; 16.5 m; 3 packages of 2 members                         |
| `deck_footing`         | `deck-footing-grid`                       | End-inclusive 6 m / 3 m and 4 m / 2 m grids each yield three lines                         | 3 × 3 = 9 footings                                                |
| `drywall_mud`          | `drywall-mud-basic`                       | `(100 - 10) × 2 × 1.10 = 198 m²`; `ceil(198 / 50)`                                         | 198 m²-equivalent coverage; 4 packages                            |
| `drywall_tape`         | `drywall-tape-round-up`                   | `100 × 1.10 = 110 m`; `ceil(110 / 50)`                                                     | 110 m; 3 rolls                                                    |
| `ceiling_drywall`      | `ceiling-drywall-standard`                | `(100 - 4) × 1.10 = 105.6 m²`; each sheet is 4.8 m²                                        | 22 sheets; 11 two-sheet packages                                  |
| `flooring_waste`       | `flooring-waste-round-up`                 | `(100 - 10) × 1.10 = 99 m²`; `ceil(99 / 20)`                                               | 99 m²; 5 packages                                                 |
| `underlayment`         | `underlayment-round-up`                   | `(100 - 10) × 1.10 = 99 m²`; `ceil(99 / 20)`                                               | 99 m²; 5 rolls/packages                                           |
| `tile_grout`           | `tile-grout-square`                       | Grid-joint fraction for 200 mm tile and 10 mm joint, then 10 mm depth and 10% allowance    | fraction 0.09297052154194985; 0.010226757369614484 m³; 3 packages |
| `tile_box`             | `tile-box-round-up`                       | `(100 - 10) × 1.10 = 99 m²`; `ceil(99 / 20)`                                               | 99 m²; 5 boxes                                                    |
| `paver_sand`           | `paver-sand-volume`                       | `100 × 0.025 × 1.2 × 1.1 = 3.3 m³`; × 1500 kg/m³                                           | 3.3 m³; 4,950 kg; 7 × 0.5 m³ packages                             |
| `insulation_bags`      | `insulation-r30`                          | `100 × 1.10 = 110 m²`; `ceil(110 / 20)`                                                    | 110 m²; 6 bags                                                    |
| `gravel_driveway`      | `gravel-volume`                           | `100 × 0.1 × 1.25 × 1.1 = 13.75 m³`; × 1600 kg/m³                                          | 13.75 m³; 22,000 kg; 3 × 5 m³ loads                               |

The complete automated catalog still supplies 79 golden fixtures, including normal, boundary, invalid, package-rounding, and Imperial/Metric-equivalence coverage. This spot check is an additional release review and does not replace those fixtures.
