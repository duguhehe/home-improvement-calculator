<?php

namespace Database\Seeders;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\Guide;
use App\Models\InternalLink;
use App\Services\StructuredContentService;
use Illuminate\Database\Seeder;
use LogicException;

class StageNineSeoSeeder extends Seeder
{
    private const SEED_VERSION = 'stage9-seo-1.0.0';

    public function run(): void
    {
        $content = app(StructuredContentService::class);
        $hubs = [];

        foreach ($this->hubRecords() as $key => $record) {
            $content->assertValid($record['content_json']);
            $hubs[$key] = $this->seedHub($key, $record);
        }

        $this->archiveSupersededCategories();
        $this->assignCalculators($hubs);

        $guides = [];
        foreach ($this->guideRecords() as $key => $record) {
            $content->assertValid($record['content_json']);
            $guides[$key] = $this->seedGuide($key, $record, $hubs[$record['hub_key']]);
        }

        $this->seedLinks($hubs, $guides);
        Calculator::query()->whereNull('editorial_review_note')->update([
            'editorial_review_note' => 'Stage 9 launch SEO content awaits product-owner editorial approval before Git closeout.',
        ]);
    }

    /** @param array<string, mixed> $record */
    private function seedHub(string $key, array $record): CalculatorCategory
    {
        $payload = $record + [
            'key' => $key,
            'content_schema_version' => '1.0.0',
            'status' => 'published',
            'published_at' => now(),
            'editorially_reviewed_at' => null,
            'editorial_review_note' => 'Stage 9 launch hub awaits product-owner editorial approval before Git closeout.',
        ];
        $hash = $this->payloadHash($payload, ['published_at']);
        $hub = CalculatorCategory::query()->where('key', $key)->first();

        if ($hub === null) {
            return CalculatorCategory::query()->create([...$payload, 'seed_version' => self::SEED_VERSION, 'seed_payload_hash' => $hash]);
        }
        if ($hub->seed_version === self::SEED_VERSION) {
            if (! hash_equals((string) $hub->seed_payload_hash, $hash)) {
                throw new LogicException("Stage 9 hub {$key} seed payload changed without a version bump.");
            }

            return $hub;
        }
        if ($hub->seed_version !== null) {
            throw new LogicException("Stage 9 hub {$key} has an unknown seed version; migrate it explicitly.");
        }

        $hub->forceFill([...$payload, 'seed_version' => self::SEED_VERSION, 'seed_payload_hash' => $hash])->save();

        return $hub;
    }

    /** @param array<string, mixed> $record */
    private function seedGuide(string $key, array $record, CalculatorCategory $hub): Guide
    {
        unset($record['hub_key']);
        $payload = $record + [
            'calculator_category_id' => $hub->getKey(),
            'key' => $key,
            'content_schema_version' => '1.0.0',
            'status' => 'published',
            'indexing_status' => 'index',
            'published_at' => now(),
            'editorially_reviewed_at' => null,
            'editorial_review_note' => 'Stage 9 launch guide awaits product-owner editorial approval before Git closeout.',
        ];
        $hash = $this->payloadHash($payload, ['published_at']);
        $guide = Guide::query()->where('key', $key)->first();

        if ($guide === null) {
            return Guide::query()->create([...$payload, 'seed_version' => self::SEED_VERSION, 'seed_payload_hash' => $hash]);
        }
        if ($guide->seed_version !== self::SEED_VERSION || ! hash_equals((string) $guide->seed_payload_hash, $hash)) {
            throw new LogicException("Stage 9 guide {$key} has a seed conflict; migrate it explicitly.");
        }

        return $guide;
    }

    /** @param array<string, CalculatorCategory> $hubs */
    private function assignCalculators(array $hubs): void
    {
        foreach (config('seo.hubs') as $hubKey => $definition) {
            Calculator::query()
                ->whereIn('key', $definition['calculator_keys'])
                ->whereNull('updated_by')
                ->update(['calculator_category_id' => $hubs[$hubKey]->getKey()]);
        }
    }

    private function archiveSupersededCategories(): void
    {
        foreach (['tile', 'insulation', 'driveway'] as $key) {
            CalculatorCategory::query()->where('key', $key)->whereNull('updated_by')->update([
                'status' => 'archived',
                'published_at' => null,
                'editorial_review_note' => 'Superseded by a broader Stage 9 launch hub; retained for historical CMS identity only.',
            ]);
        }
    }

    /** @param array<string, CalculatorCategory> $hubs
     * @param  array<string, Guide>  $guides
     */
    private function seedLinks(array $hubs, array $guides): void
    {
        foreach (config('seo.hubs') as $hubKey => $definition) {
            $hub = $hubs[$hubKey];
            $guide = $guides[$definition['guide_key']];
            $calculators = Calculator::query()->whereIn('key', $definition['calculator_keys'])->get()->keyBy('key');
            $ordered = collect($definition['calculator_keys'])->map(fn (string $key) => $calculators[$key])->values();

            $this->link($hub, $guide, 'related_guide', $guide->title, 100);
            $this->link($guide, $hub, 'parent_hub', $hub->name, 0);

            foreach ($ordered as $index => $calculator) {
                $this->link($hub, $calculator, 'hub_calculator', $calculator->title, $index);
                $this->link($guide, $calculator, 'related_calculator', $calculator->title, $index);
                $this->link($calculator, $hub, 'parent_hub', $hub->name, 0);
                $this->link($calculator, $guide, 'related_guide', $guide->title, 10);

                $relatedCount = min(3, $ordered->count() - 1);
                for ($offset = 1; $offset <= $relatedCount; $offset++) {
                    $related = $ordered[($index + $offset) % $ordered->count()];
                    $this->link($calculator, $related, 'related_calculator', $related->title, 20 + $offset);
                }
                $next = $ordered[($index + 1) % $ordered->count()];
                $this->link($calculator, $next, 'next_step', 'Continue with '.$next->title, 50);
            }
        }
    }

    private function link(object $source, object $target, string $relationship, string $anchor, int $order): void
    {
        InternalLink::query()->firstOrCreate([
            'source_type' => $source::class,
            'source_id' => $source->getKey(),
            'target_type' => $target::class,
            'target_id' => $target->getKey(),
            'relationship' => $relationship,
        ], ['anchor_text' => $anchor, 'sort_order' => $order, 'is_active' => true]);
    }

    /** @return array<string, array<string, mixed>> */
    private function hubRecords(): array
    {
        return [
            'fence' => $this->hub('Fence Calculators', 'fence', 'Plan fence layout, posts, concrete, pickets, panels, rails, and spacing with a measurement-first workflow.', 'Fence Calculators for Posts, Pickets and Materials', [
                'Walk the full fence line and split it at corners, gates, and changes in direction.',
                'Plan post layout before estimating infill, rails, and concrete.',
                'Confirm product dimensions, property limits, utilities, frost requirements, and local rules before buying.',
            ], 'Start with a sketch that labels every run and fixed opening. Use the spacing calculator for layout, then estimate the materials tied to that layout.'),
            'deck' => $this->hub('Deck Calculators', 'deck', 'Estimate deck joist layout, footing grid, and screw quantities from project-approved dimensions and spacing.', 'Deck Calculators for Joists, Footings and Screws', [
                'Record the deck length and width and identify the direction of boards and joists.',
                'Use spacing and footing locations from an approved design rather than asking an estimator to design the structure.',
                'Estimate fasteners after the board and support layout is settled.',
            ], 'These tools estimate quantities from supplied design inputs. They do not select spans, footing dimensions, connections, loads, species, or grades.'),
            'drywall' => $this->hub('Drywall Calculators', 'drywall', 'Plan drywall sheets, screws, tape, and joint compound for measured wall and ceiling surfaces.', 'Drywall Calculators for Sheets, Screws and Finishing', [
                'Measure wall and ceiling surfaces separately, then record doors and windows as exclusions.',
                'Choose sheet dimensions and fastening rules for the exact assembly.',
                'Estimate tape and compound only after the sheet layout and finish requirements are understood.',
            ], 'Keep wall and ceiling rules separate. Fire-rated, acoustic, moisture-resistant, multi-layer, or tested assemblies require the current system documents.'),
            'flooring' => $this->hub('Flooring & Tile Calculators', 'flooring-tile', 'Estimate flooring, tile, underlayment, grout, waste, boxes, and purchase coverage without hiding allowances.', 'Flooring and Tile Calculators for Coverage and Waste', [
                'Measure each room or section and subtract only areas that will not receive material.',
                'Choose an explicit layout allowance based on cuts, pattern, direction, breakage, and spare material.',
                'Use coverage printed on the exact box, roll, bag, or product data sheet.',
            ], 'Required installed coverage and rounded purchase coverage are different. Keep product lots, returns, and future repair stock in the buying decision.'),
            'outdoor' => $this->hub('Outdoor Materials Calculators', 'outdoor-materials', 'Estimate paver layers, driveway gravel, and insulation packages with explicit depth, compaction, density, and product coverage.', 'Outdoor Material Calculators for Pavers, Gravel and Insulation', [
                'Measure the actual treatment area and separate exclusions or distinct layers.',
                'Keep compacted design volume separate from loose purchase volume.',
                'Confirm supplier density, package capacity, product coverage, and site conditions before ordering.',
            ], 'Outdoor quantities vary with excavation, subgrade, drainage, compaction, delivery units, and product systems. These estimates do not replace site or structural design.'),
        ];
    }

    /** @param list<string> $workflow
     * @return array<string, mixed>
     */
    private function hub(string $name, string $slug, string $summary, string $seoTitle, array $workflow, string $education): array
    {
        return [
            'name' => $name,
            'slug' => $slug,
            'summary' => $summary,
            'seo_title' => $seoTitle,
            'meta_description' => $summary,
            'sort_order' => 0,
            'content_json' => ['version' => '1.0.0', 'blocks' => [
                ['type' => 'paragraph', 'text' => $summary],
                ['type' => 'steps', 'eyebrow' => 'Recommended workflow', 'heading' => 'Measure once, estimate in project order', 'items' => $workflow],
                ['type' => 'section', 'eyebrow' => 'Planning method', 'heading' => 'Turn measurements into purchase decisions', 'paragraphs' => [$education], 'items' => ['Keep assumptions with the estimate.', 'Separate required material from rounded packages.', 'Recheck current product instructions and local requirements.']],
                ['type' => 'notice', 'heading' => 'Estimates, not project approval', 'text' => 'Calculator results support material planning. Verify critical dimensions, current product instructions, design documents, site conditions, and local requirements before work or purchase.'],
            ]],
        ];
    }

    /** @return array<string, array<string, mixed>> */
    private function guideRecords(): array
    {
        return [
            'measure_fence_project' => $this->guide(
                'fence', 'How to Measure a Fence Project', 'how-to-measure-a-fence-project',
                'Create a fence measurement plan that separates runs, corners, gates, grade changes, posts, and material decisions.',
                'How to Measure a Fence Project',
                ['Mark property limits only from reliable records or a qualified survey.', 'Walk the line and label every straight run between corners or direction changes.', 'Record each gate opening and other fixed interruption separately.', 'Note slope, grade breaks, utilities, access limits, and changes in fence type.'],
                'fence-run', ['Start', 'Corner', 'Gate opening', 'End'],
                ['A sketch has two connected runs: 24 ft and 36 ft, plus a 4 ft gate recorded as a fixed opening.', 'Keep the two runs separate for post layout so the shared corner is counted once by the applicable calculator. Treat the gate posts and hardware requirements as project-specific checks.'],
                ['Measurements follow the intended fence centerline.', 'Gate clear width is confirmed from the selected hardware system.', 'Post spacing and footing dimensions come from the approved design, product instructions, and local conditions.'],
                'Begin with Fence Post Spacing, then carry the layout into concrete, picket, or privacy-fence material estimates.'
            ),
            'estimate_deck_materials' => $this->guide(
                'deck', 'How to Estimate Deck Materials', 'how-to-estimate-deck-materials',
                'Organize deck dimensions and approved structural decisions before estimating joists, footings, boards, and fasteners.',
                'How to Estimate Deck Materials from an Approved Layout',
                ['Draw the ledger or freestanding edge, beam lines, joist direction, and deck-board direction.', 'Record overall dimensions and any openings, steps, bump-outs, or angled sections separately.', 'Obtain approved joist spans, spacing, beam support, footing locations, and connections.', 'Use actual board width, gap, fastener pattern, and package data from the selected products.'],
                'deck-grid', ['Deck edge', 'Joist lines', 'Beam/support line', 'Board direction'],
                ['For a rectangular deck, first confirm which dimension runs across the joists and which is the joist length.', 'Use the approved on-center spacing to estimate joist lines, then use board rows and support crossings to estimate screws. Keep footing layout as its own design-dependent step.'],
                ['The calculator receives an approved layout; it does not size structural members.', 'Actual stock lengths, splice rules, blocking, stairs, guards, fascia, and hardware are planned separately.', 'Fastener type and corrosion resistance match the material system and exposure.'],
                'Use the Joist Calculator first, then check footings and screws against the same approved geometry.'
            ),
            'measure_drywall_walls_ceilings' => $this->guide(
                'drywall', 'How to Measure Drywall for Walls and Ceilings', 'how-to-measure-drywall-for-walls-and-ceilings',
                'Measure walls, ceilings, openings, sheet sizes, layers, joints, and fastening assumptions without mixing unlike assemblies.',
                'How to Measure Drywall for Walls and Ceilings',
                ['List every wall as length by height and every ceiling as length by width.', 'Record doors, windows, and other true exclusions, but keep small cutoffs conservative.', 'Separate wall and ceiling totals because sheet orientation and fastening rules can differ.', 'Record sheet dimensions, layer count, framing spacing, joint lengths, and the selected system requirements.'],
                'drywall-surfaces', ['Wall surfaces', 'Openings', 'Ceiling surface', 'Sheet orientation'],
                ['A room has four measured wall rectangles and one ceiling rectangle. Subtract confirmed door and window openings only from the affected wall total.', 'Run wall and ceiling estimates separately, then combine material lists only where the exact sheet, screw, tape, or compound specification is compatible.'],
                ['The room geometry is regular enough to model with rectangles.', 'Special soffits, curves, shafts, repairs, and access waste are measured separately.', 'Fire, acoustic, moisture, impact, and multi-layer systems follow their tested assembly documents.'],
                'Estimate ceiling sheets and screws separately from wall work, then measure tapeable joints and compound coverage.'
            ),
            'calculate_flooring_tile_waste' => $this->guide(
                'flooring', 'How to Calculate Flooring and Tile Waste', 'how-to-calculate-flooring-and-tile-waste',
                'Build a net coverage total, choose a visible project allowance, and translate it into whole boxes or rolls.',
                'How to Calculate Flooring and Tile Waste',
                ['Split irregular rooms into measured rectangles and record each area.', 'Subtract only permanent exclusions that will not receive material.', 'Identify pattern, direction, room transitions, cut complexity, breakage risk, and desired spare stock.', 'Read usable coverage from the exact carton or roll and confirm lot and return constraints.'],
                'coverage-flow', ['Gross measured area', 'True exclusions', 'Net coverage', 'Allowance and packages'],
                ['A project has two rooms and a closet, with a fixed cabinet footprint that will not receive flooring.', 'Add the three included areas, subtract the confirmed cabinet footprint, then apply the chosen project allowance. Round the adjusted requirement up using the exact box coverage instead of rounding room-by-room.'],
                ['All included areas use the same compatible product and installation direction.', 'The allowance is an explicit planning choice, not a universal recommendation.', 'Tile caliber, flooring lot, pattern repeats, damaged pieces, and future repairs can justify separate spare stock.'],
                'Use Flooring Waste to examine the allowance, then use the product-specific box, tile, grout, or underlayment calculator.'
            ),
            'estimate_paver_gravel_base_materials' => $this->guide(
                'outdoor', 'How to Estimate Paver, Gravel, and Base Materials', 'how-to-estimate-paver-gravel-and-base-materials',
                'Measure outdoor areas and keep compacted design layers, loose purchase quantities, density, and supplier units distinct.',
                'How to Estimate Paver, Gravel and Base Materials',
                ['Divide the project into measured rectangles or other supported shapes and remove confirmed exclusions.', 'Record the compacted depth of each material layer from the approved project design.', 'Confirm the loose-volume or compaction convention used by the supplier or product system.', 'Verify density, delivery unit, bag or bulk capacity, waste, access, drainage, and site conditions.'],
                'layer-section', ['Finished surface', 'Bedding layer', 'Compacted base', 'Prepared subgrade'],
                ['A patio plan identifies one compacted base layer and one bedding layer over the same net area.', 'Estimate each layer independently because depth, compaction behavior, density, and supplier units differ. Do not reuse a paver-base quantity as a bedding-sand or driveway-gravel quantity.'],
                ['Dimensions describe the finished footprint; excavation and edge conditions are checked separately.', 'Compacted depth and loose purchase multiplier come from the current design, material, or supplier.', 'The estimate does not design drainage, bearing capacity, frost protection, pavement structure, or excavation safety.'],
                'Use Paver Base or Paver Sand for separate layers; use Gravel Driveway only with driveway-specific design inputs and supplier data.'
            ),
        ];
    }

    /** @param list<string> $steps
     * @param  list<string>  $labels
     * @param  list<string>  $example
     * @param  list<string>  $assumptions
     * @return array<string, mixed>
     */
    private function guide(string $hubKey, string $title, string $slug, string $excerpt, string $seoTitle, array $steps, string $variant, array $labels, array $example, array $assumptions, string $next): array
    {
        return [
            'hub_key' => $hubKey,
            'title' => $title,
            'slug' => $slug,
            'path' => "/guides/{$slug}/",
            'excerpt' => $excerpt,
            'seo_title' => $seoTitle,
            'meta_description' => $excerpt,
            'content_json' => ['version' => '1.0.0', 'blocks' => [
                ['type' => 'paragraph', 'text' => $excerpt],
                ['type' => 'steps', 'eyebrow' => 'Measurement workflow', 'heading' => 'Build a reliable project sketch', 'items' => $steps],
                ['type' => 'diagram', 'heading' => 'Measurement map', 'caption' => 'Use this planning sequence as a labeled sketch, not as a construction drawing.', 'variant' => $variant, 'labels' => $labels],
                ['type' => 'section', 'eyebrow' => 'Worked example', 'heading' => 'Worked example', 'paragraphs' => $example, 'items' => ['Keep the original measurements with the estimate.', 'Record every selected allowance and product quantity.', 'Recalculate when the layout or product changes.']],
                ['type' => 'section', 'eyebrow' => 'Assumptions', 'heading' => 'State what the estimate assumes', 'paragraphs' => ['A useful estimate is reproducible because its geometry, product data, and limitations remain visible.'], 'items' => $assumptions],
                ['type' => 'section', 'eyebrow' => 'Field check', 'heading' => 'Before you calculate', 'paragraphs' => ['Revisit the site with the sketch and confirm dimensions at the locations that control material quantities.'], 'items' => ['Check units and decimal placement.', 'Photograph or note irregular transitions.', 'Confirm package coverage and supplier units.', 'Keep local-code, manufacturer, and design requirements separate from quantity arithmetic.']],
                ['type' => 'notice', 'heading' => 'Planning limitation', 'text' => 'This guide supports measurement and material estimation. It does not approve structural design, code compliance, product suitability, site safety, or installation details.'],
                ['type' => 'section', 'eyebrow' => 'Next step', 'heading' => 'Move from the sketch to calculators', 'paragraphs' => [$next], 'items' => ['Use the relevant calculator linked below.', 'Review its method, assumptions, warnings, and source information.', 'Save compatible results to a Project only after confirming the inputs.']],
            ]],
        ];
    }

    /** @param array<string, mixed> $payload
     * @param  list<string>  $except
     */
    private function payloadHash(array $payload, array $except): string
    {
        foreach ($except as $key) {
            unset($payload[$key]);
        }

        return hash('sha256', json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    }
}
