# Stage 8 formula and source matrix

Status: architecture review baseline for Stage 8 implementation
Reviewed: 2026-09-23
Scope: the 16 launch calculators added in Stage 8; the four existing production calculators retain their approved formulas.

## Guardrails

- The only top-level formula families remain `linear_equal_spacing_v1`, `coverage_package_v1`, `fastener_grid_v1`, and `layer_volume_v1`.
- Stage 8 adds calculator bindings to those families. A binding declares its own typed input/output contract and delegates to reusable geometry, coverage, package, money, spacing, fastener, or layer-volume primitives. It is not a new formula family.
- Physical quantities normalize to SI. Packages round up only when a package capacity is supplied. Money uses integer minor units only when both price and currency are supplied.
- A value without a reliable universal source is an explicit user input. Source documents establish applicability and cautions; they do not silently supply structural design, material density, yield, coverage, waste, or price.
- Every result is an estimate. Structural, code-sensitive, fire-rated, tested, proprietary, and manufacturer-specific work requires verification against the current project documents, product instructions, and local requirements.

## Architecture review

The existing plugin contract was originally one fixed input/output shape per formula family. That is too narrow for truthful reuse: for example, a flooring-box coverage model and a tape-length coverage model share package rounding but do not share field names or physical units. Stage 8 therefore uses a versioned per-calculator binding map on each existing family. Catalog validation and the engine resolve the binding by calculator key before validating fields and metrics. Existing four bindings retain their approved inputs and arithmetic.

The shared Stage 8 calculator page is schema-driven. Definitions supply labels, units, validation ranges, and renderer sections; the formula binding supplies deterministic TypeScript arithmetic; CMS supplies escaped editorial content and non-executable source records. The generic page uses the existing result view-model and Project snapshot/shopping contracts. PHP, Blade, controllers, seed data, and CMS records contain no executable formula.

## Batch A — Fence

### `fence_post_concrete`

- Route/category: `/fence/fence-post-concrete-calculator/`; Fence.
- Intent/family/composition: estimate cylindrical hole volume less cylindrical post displacement, multiplied by hole count and explicit waste; `layer_volume_v1` using reusable cylindrical-displacement and package primitives. Generic plugin extension required.
- Inputs: hole count, hole diameter, hole depth, post diameter, waste percentage, optional package yield, package price, and currency.
- Outputs/materials: net concrete volume, waste volume, required volume, optional whole packages and cost; stable `fence_post_concrete` concrete shopping line.
- Package/cost: package yield is always user supplied from the exact product label; no yield or price is invented.
- Rules/source: no numeric preset. QUIKRETE Concrete Calculator, current web tool retrieved 2026-09-23, <https://www.quikrete.com/calculator/main.asp>, supports product-specific volume/yield planning. Applicability is material estimating only.
- Safety limit: verify hole diameter/depth, frost, soil, wind, loads, utilities, local requirements, and product instructions; this does not design a footing or fence.
- Fixtures: single hole with displacement, multiple holes exact package boundary, metric equivalent with round-up; invalid post diameter at least hole diameter and zero yield.
- Project compatibility key: `fence_post_concrete@1`.

### `fence_picket_spacing`

- Route/category: `/fence/fence-picket-spacing-calculator/`; Fence.
- Intent/family/composition: fit whole pickets across an explicit clear run with equal gaps no greater than the user-entered maximum; `linear_equal_spacing_v1` using a reusable repeated-member layout primitive. Generic plugin extension required.
- Inputs: clear run length, picket width, maximum gap, optional picket package size/price/currency.
- Outputs/materials: picket count, equal actual gap, occupied width, optional packages/cost; stable `fence_pickets` shopping line.
- Package/cost: optional package count rounds up; loose pickets remain a whole required count when no package is supplied.
- Rules/source: no spacing preset. Values are project/product inputs. Internal formula documentation is versioned `1.0.0`; no structural claim is sourced.
- Safety limit: verify local opening limits, child/pet safety, product dimensions, fence design, and property requirements.
- Fixtures: exact fit, reduced equal gap, metric equivalent/packaging; invalid run narrower than one picket and zero gap limit.
- Project compatibility key: `fence_picket_spacing@1`.

### `privacy_fence`

- Route/category: `/fence/privacy-fence-calculator/`; Fence.
- Intent/family/composition: plan separate posts, pickets/panels, rails, and concrete from explicit layout inputs; `linear_equal_spacing_v1` composed with repeated-member, interval, and per-post material primitives. Generic plugin extension required.
- Inputs: run length, maximum post spacing, fence height, infill mode, picket/panel width, gap, rails per bay, concrete per post, and optional package/cost inputs.
- Outputs/materials: posts, bays, pickets/panels, rails and rail length, concrete volume, optional packages/cost; separate stable shopping lines.
- Package/cost: every package capacity and price is optional and explicit; no combined currency total is shown for mixed currencies.
- Rules/source: layout values are user inputs. QUIKRETE calculator (retrieved 2026-09-23) is cited only for verifying product yield; internal formula documentation version `1.0.0` documents geometry.
- Safety limit: not a structural, wind, footing, property-line, utility, or code design.
- Fixtures: picket mode, panel mode, metric equivalent with multi-material shopping; invalid panel wider than bay and non-positive concrete quantity.
- Project compatibility key: `privacy_fence@1`.

## Batch B — Deck

### `deck_screw`

- Route/category: `/deck/deck-screw-calculator/`; Deck.
- Intent/family/composition: estimate board/joist crossings and explicit screws per crossing; `fastener_grid_v1` using a generic orthogonal-crossing binding. Generic plugin extension required.
- Inputs: deck length/width, board face width, board gap, joist spacing, screws per crossing, explicit allowance, optional package size/price/currency.
- Outputs/materials: board rows, joist lines, crossings, screws before allowance, required screws, optional packages/cost; `deck_screws` shopping line.
- Package/cost: whole screw and package rounding; price is optional and minor-unit safe.
- Rules/source: no universal preset. Simpson Strong-Tie, “Deck Construction and Fastening Tips,” retrieved 2026-09-23, <https://www.strongtie.com/products/fastening-systems/technical-notes/deck-tips>, requires product/manufacturer-specific fastening choices. Binding version `1.0.0` records user-entered geometry.
- Safety limit: fastener type, corrosion resistance, board system, diagonal layouts, connections, and structural design require manufacturer/design/local verification.
- Fixtures: one screw pattern, two-per-crossing with allowance, metric equivalent/package boundary; invalid board/gap geometry and zero joist spacing.
- Project compatibility key: `deck_screw@1`.

### `deck_joist`

- Route/category: `/deck/deck-joist-calculator/`; Deck.
- Intent/family/composition: count equally spaced joists and total joist length from user-approved layout; `linear_equal_spacing_v1` using an interval-line primitive. Generic plugin extension required.
- Inputs: deck width across joists, joist length, maximum on-center spacing, include both rim/end lines, explicit waste, optional pieces per package/price/currency.
- Outputs/materials: joist count, actual spacing, raw and waste-adjusted linear length, optional packages/cost; `deck_joists` shopping line.
- Package/cost: optional package behavior; required joists are whole items.
- Rules/source: spacing is a user input. American Wood Council DCA 6-2015, retrieved 2026-09-23, <https://awc.org/wp-content/uploads/2022/02/AWC-DCA62015-DeckGuide-1804.pdf>, documents that allowable spans depend on species, grade, size, spacing, loads, and conditions.
- Safety limit: calculator does not select joist size, species, grade, span, load capacity, ledger, beam, or connection design.
- Fixtures: exact spacing, equalized spacing, metric equivalent/waste; invalid zero spacing and unsupported end-line geometry.
- Project compatibility key: `deck_joist@1`.

### `deck_footing`

- Route/category: `/deck/deck-footing-calculator/`; Deck.
- Intent/family/composition: count a rectangular footing grid from explicit row/column maximum spacing; `linear_equal_spacing_v1` using two interval-line axes. Generic plugin extension required.
- Inputs: deck length/width, maximum row spacing, maximum column spacing, include perimeter positions, optional unit/package price/currency.
- Outputs/materials: rows, columns, actual spacings, footing count, optional package/cost; `deck_footings` shopping line.
- Package/cost: optional package or per-footing price only; no footing dimensions are inferred.
- Rules/source: all spacing is user supplied. AWC DCA 6-2015 (retrieved 2026-09-23) is applicability/limitation context, not an automatic layout rule.
- Safety limit: does not design footing diameter, depth, bearing area, frost protection, loads, posts, beams, or lateral resistance.
- Fixtures: exact 2-D grid, rounded grid, metric equivalent/cost; invalid zero dimension and spacing exceeding supported geometry.
- Project compatibility key: `deck_footing@1`.

## Batch C — Drywall

### `drywall_mud`

- Route/category: `/drywall/drywall-mud-calculator/`; Drywall.
- Intent/family/composition: apply user/product-supplied compound coverage and explicit coats/allowance to net drywall area; `coverage_package_v1` using a coverage/package primitive. Generic plugin extension required.
- Inputs: included/excluded area, coats factor, coverage per container, allowance, optional price/currency.
- Outputs/materials: net area, adjusted treatment area, required compound coverage, whole containers, purchased coverage, cost; `drywall_joint_compound` shopping line.
- Package/cost: coverage comes from the exact product/document; whole containers and optional price.
- Rules/source: USG Sheetrock Installation and Finishing Guide J371, retrieved 2026-09-23, <https://www.usg.com/content/dam/USG/pdpmovedocuments/sheetrock-gypsum-panels-installation-guide-en-J371.pdf>, says its compound coverage figures are approximate for typical rooms. No product coverage is silently defaulted.
- Safety limit: finish level, joint geometry, corner bead, tool technique, substrate, drying, and product choice change consumption.
- Fixtures: one coat factor, multiple coats/allowance, metric equivalent/exclusions; invalid exclusions and zero coverage.
- Project compatibility key: `drywall_mud@1`.

### `drywall_tape`

- Route/category: `/drywall/drywall-tape-calculator/`; Drywall.
- Intent/family/composition: estimate tape from explicit joint length and allowance, then round to roll length; `coverage_package_v1` using a linear-coverage binding. Generic plugin extension required.
- Inputs: total tapeable joint length, allowance, optional roll length/price/currency.
- Outputs/materials: required tape length, allowance length, optional rolls/purchased length/cost; `drywall_tape` shopping line.
- Package/cost: roll length is user/product supplied; no roll size is assumed.
- Rules/source: USG J371 (retrieved 2026-09-23) documents tape over butt, tapered, and inside-corner joints. Length is measured by the user; no universal area-to-tape conversion is used.
- Safety limit: verify finish system, joint type, corners, repairs, overlaps, product compatibility, and tested assemblies.
- Fixtures: exact roll, round-up roll, metric equivalent/no package; invalid zero length and negative allowance.
- Project compatibility key: `drywall_tape@1`.

### `ceiling_drywall`

- Route/category: `/drywall/ceiling-drywall-calculator/`; Drywall.
- Intent/family/composition: net ceiling area plus explicit waste divided by user-supplied sheet area; `coverage_package_v1`. Generic plugin extension required.
- Inputs: included/excluded ceiling area, waste, sheet length/width, sheets per package, optional package price/currency.
- Outputs/materials: net area, required coverage, whole sheets, optional packages, purchased coverage/cost; `ceiling_drywall_panels` shopping line.
- Package/cost: sheet dimensions are explicit; package behavior optional.
- Rules/source: USG J371 (retrieved 2026-09-23) documents gypsum-panel measuring/cutting and installation context. It supplies no universal waste default here.
- Safety limit: does not approve framing, sag resistance, fasteners, fire/acoustic/tested assemblies, moisture exposure, lifts, or code compliance.
- Fixtures: standard sheet, nonstandard sheet with exclusions, metric equivalent/package round-up; invalid exclusions and zero sheet dimension.
- Project compatibility key: `ceiling_drywall@1`.

## Batch D — Flooring and tile

### `flooring_waste`

- Route/category: `/flooring/flooring-waste-calculator/`; Flooring.
- Intent/family/composition: separate net installed area, explicit waste allowance, and required purchase area; `coverage_package_v1` without mandatory packaging. Generic plugin extension required.
- Inputs: included/excluded area, user-selected waste percentage, optional package coverage/price/currency.
- Outputs/materials: net area, waste quantity, required area, optional packages/purchased area/cost; `flooring_material` shopping line.
- Package/cost: optional; absent coverage produces no package count.
- Rules/source: no universal waste preset. Exact product and layout instructions are the authority; internal methodology version `1.0.0` documents arithmetic.
- Safety limit: pattern, direction, defects, matching lots, cuts, acclimation, and return policy affect actual waste.
- Fixtures: zero waste, nonzero waste/exclusions, metric equivalent/package exact boundary; invalid exclusions and 100% edge case.
- Project compatibility key: `flooring_waste@1`.

### `underlayment`

- Route/category: `/flooring/underlayment-calculator/`; Flooring.
- Intent/family/composition: net area plus explicit overlap/waste divided by product-specific roll/sheet coverage; `coverage_package_v1`. Generic plugin extension required.
- Inputs: included/excluded area, allowance, coverage per package, optional price/currency.
- Outputs/materials: net area, allowance area, required coverage, packages, purchased coverage, cost; `flooring_underlayment` shopping line.
- Package/cost: product label controls coverage; whole packages and optional price.
- Rules/source: Schluter DITRA product data sheet 6.1, retrieved 2026-09-23, <https://assets.schluter.com/asset/570120892212/document_pqkkvhonrl1679s5sv1vfhp70l/schlueter_db_6_1_ditra_uk?content-disposition=inline>, demonstrates product/system-specific applicability; no DITRA package size is assumed.
- Safety limit: verify substrate, overlaps/seams, waterproofing details, compatible adhesives, movement joints, product system, and local requirements.
- Fixtures: exact roll, overlap/waste round-up, metric equivalent/exclusions; invalid zero coverage.
- Project compatibility key: `underlayment@1`.

### `tile_grout`

- Route/category: `/tile/tile-grout-calculator/`; Tile.
- Intent/family/composition: theoretical grout-joint volume from tile module geometry, joint depth, and explicit allowance; optional product container yield; `layer_volume_v1` using a reusable repeated-cell void-volume primitive. Generic plugin extension required.
- Inputs: tiled area, tile length/width, joint width/depth, allowance, optional grout volume per container, price, currency.
- Outputs/materials: joint fraction, theoretical grout volume, allowance volume, required volume, optional containers/purchased volume/cost; `tile_grout` shopping line.
- Package/cost: user supplies product yield/capacity; theoretical volume is not labeled guaranteed product coverage.
- Rules/source: MAPEI Flexcolor CQ technical data sheet, retrieved 2026-09-23, <https://cdnmedia.mapei.com/docs/librariesprovider33/products-documents/1_3000066-mapei-flexcolor-cq-eng-usa_399981e0f05c40be9765686b2a894d78.pdf?sfvrsn=b70f8287_0>, states coverage is approximate and varies with tile geometry and methods. No MAPEI value is applied to another product.
- Safety limit: verify product suitability, joint range, tile thickness/profile, waste, application, cleaning, and manufacturer coverage.
- Fixtures: square tile, rectangular tile, metric equivalent/container boundary; invalid joint width relative to tile and zero depth.
- Project compatibility key: `tile_grout@1`.

### `tile_box`

- Route/category: `/tile/tile-box-calculator/`; Tile.
- Intent/family/composition: net tile area plus explicit waste rounded to product box coverage; `coverage_package_v1`. Generic plugin extension required.
- Inputs: included/excluded area, waste, coverage per box, optional price/currency.
- Outputs/materials: net area, waste, required/purchased coverage, boxes, surplus, cost; `tile_boxes` shopping line.
- Package/cost: identical safe package primitive to Flooring Box but its own binding, material identity, labels, docs, and fixtures.
- Rules/source: exact tile carton controls coverage; no universal value. MAPEI technical library, retrieved 2026-09-23, <https://www.mapei.com/us/en-us/tools-and-downloads/technical-library>, is cited for product-system verification rather than a numeric default.
- Safety limit: pattern, layout, breakage, shade/caliber lots, cuts, spares, substrate, and return rules affect purchase.
- Fixtures: exact boxes, round-up/waste, metric equivalent/exclusions; invalid zero box coverage.
- Project compatibility key: `tile_box@1`.

## Batch E — Landscape, insulation, and driveway

### `paver_sand`

- Route/category: `/pavers/paver-sand-calculator/`; Pavers.
- Intent/family/composition: compacted bedding volume from net area and explicit depth, then explicit loose multiplier/waste and optional density/package/cost; `layer_volume_v1`. Generic plugin extension required.
- Inputs: included/excluded area, bedding depth, loose-volume multiplier, waste, optional density, package volume or mass, price basis, price, currency.
- Outputs/materials: net area, compacted/loose/waste/purchase volume, optional mass, packages, cost; `paver_bedding_sand` shopping line.
- Package/cost: uses existing paver layer package and minor-unit primitives; every supplier quantity is explicit.
- Rules/source: Belgard Product Installation Guide BEL24-D-298050, published 2025 and retrieved 2026-09-23, <https://www.belgard.com/wp-content/uploads/2025/05/Product-Installation-Guide_WEB_BEL24-D-298050.pdf>, describes a nominal 1-inch uncompacted bedding layer. The calculator requires confirmation rather than treating it as universal.
- Safety limit: verify paver system, material gradation, final depth, drainage, base, compaction, supplier state, and local conditions.
- Fixtures: volume-only, density/package, metric equivalent/exclusions; invalid zero depth and incompatible package basis.
- Project compatibility key: `paver_sand@1`.

### `insulation_bags`

- Route/category: `/insulation/insulation-bags-calculator/`; Insulation.
- Intent/family/composition: net area divided by product coverage per bag at the selected target R-value, plus explicit allowance; `coverage_package_v1`. Generic plugin extension required.
- Inputs: included/excluded area, target R-value, product coverage per bag at that R-value, minimum installed thickness for disclosure, allowance, optional price/currency.
- Outputs/materials: net area, target R-value, minimum thickness, adjusted area, bags, purchased coverage, cost; `insulation_bags` shopping line.
- Package/cost: product-specific coverage is required; bags round up; price optional.
- Rules/source: Owens Corning ProCat Product Data Sheet, Pub. No. 10019483-I, retrieved 2026-09-23, <https://ww2.owenscorning.com/procat/docs/10019483ProCatInsulationDataSheet.pdf>, ties coverage, bag count, thickness, and R-value to that specific system. Users must enter the exact product label data.
- Safety limit: no installed R-value guarantee; installation quality, density, thickness, compression, voids, ventilation, heat-source clearances, equipment, climate, and local code matter.
- Fixtures: two target/product coverage combinations, metric equivalent/round-up; invalid missing coverage/thickness and exclusions.
- Project compatibility key: `insulation_bags@1`.

### `gravel_driveway`

- Route/category: `/driveway/gravel-driveway-calculator/`; Driveway.
- Intent/family/composition: volume from net driveway area and explicit compacted depth, then explicit loose multiplier/waste and optional purchase density/package/cost; `layer_volume_v1`. Generic plugin extension required.
- Inputs: included/excluded area, compacted depth, loose-volume multiplier, waste, optional purchase bulk density, package/bulk basis, price, currency.
- Outputs/materials: net area, compacted/loose/waste/purchase volume, optional mass/packages/cost; `driveway_gravel` shopping line.
- Package/cost: supplier-specific state, density, package, and price remain explicit.
- Rules/source: Federal Highway Administration, _Gravel Roads Construction & Maintenance Guide_, August 2015, retrieved 2026-09-23 via <https://www.fhwa.dot.gov/construction/library.cfm>, establishes that gravel-road design and maintenance are context dependent. It is not used as a residential depth preset.
- Safety limit: not pavement or structural design; verify subgrade, drainage, frost, traffic/load, gradation, geotextile, compaction, supplier density, permits, and local requirements.
- Fixtures: volume only, mass/bulk purchase, metric equivalent/exclusions; invalid zero depth, wrong density basis, and exclusions at gross area.
- Project compatibility key: `gravel_driveway@1`.

## Review conclusion

All 16 calculators can be represented by binding/composition extensions to the four approved families. No fifth top-level formula family is necessary. The extension point is generic (per-calculator typed contracts plus reusable primitives), preserves the approved four prototype calculations, keeps executable arithmetic in TypeScript, and keeps all unverified product/rule quantities as explicit user input.
