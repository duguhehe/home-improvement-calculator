<?php

namespace Database\Seeders;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\InternalLink;
use App\Models\Material;
use App\Models\Source;
use App\Services\CalculatorManifestService;
use App\Services\CalculatorPublicationService;
use App\Services\StructuredContentService;
use Illuminate\Database\Seeder;
use LogicException;

class StageEightCalculatorSeeder extends Seeder
{
    private const SEED_VERSION = 'stage8-1.0.0';

    public function run(): void
    {
        $manifest = app(CalculatorManifestService::class)->load();
        $publication = app(CalculatorPublicationService::class);
        $structuredContent = app(StructuredContentService::class);
        $categories = $this->categories();
        $sources = $this->sources();
        $materials = $this->materials();

        foreach ($this->records() as $key => $record) {
            $definition = collect($manifest['definitions'])->firstWhere('key', $key);
            if (! is_array($definition)) {
                throw new LogicException("Stage 8 definition {$key} is missing from the manifest.");
            }
            $content = $this->content($record);
            $structuredContent->assertValid($content);
            $payload = [
                'calculator_category_id' => $categories[$record['category']]->getKey(),
                'key' => $key,
                'title' => $record['title'],
                'slug' => trim(basename(rtrim($definition['route'], '/'))),
                'path' => $definition['route'],
                'short_description' => $record['summary'],
                'definition_key' => $definition['key'],
                'definition_version' => $definition['version'],
                'formula_key' => $definition['formula']['identifier'],
                'formula_version' => $definition['formula']['version'],
                'default_unit_system' => 'imperial',
                'supported_unit_systems' => ['imperial', 'metric'],
                'content_schema_version' => '1.0.0',
                'content_json' => $content,
                'status' => 'draft',
                'indexing_status' => 'noindex',
                'seo_title' => $record['title'],
                'meta_description' => $record['meta'],
                'h1' => $record['title'],
                'seed_version' => self::SEED_VERSION,
            ];
            $hash = hash('sha256', json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
            $calculator = Calculator::query()->where('key', $key)->first();
            if ($calculator !== null) {
                if ($calculator->seed_version !== self::SEED_VERSION || ! hash_equals((string) $calculator->seed_payload_hash, $hash)) {
                    throw new LogicException("Stage 8 calculator {$key} has a seed conflict; migrate it explicitly.");
                }

                continue;
            }
            $calculator = Calculator::query()->create([...$payload, 'seed_payload_hash' => $hash]);
            $calculator->sources()->sync([$sources[$record['source']]->getKey() => ['is_required' => true, 'sort_order' => 0]]);
            $calculator->materials()->sync(collect($record['materials'])->mapWithKeys(
                fn (string $material) => [$materials[$material]->getKey() => ['is_required' => false]],
            )->all());
            $publication->publish($calculator, null);
        }

        $this->relatedLinks();
    }

    /** @return array<string, CalculatorCategory> */
    private function categories(): array
    {
        $records = [
            'fence' => ['Fence Calculators', 'fence', 'Plan fence layouts and separate material quantities.'],
            'deck' => ['Deck Calculators', 'deck', 'Plan deck layout and material quantities without replacing structural design.'],
            'drywall' => ['Drywall Calculators', 'drywall', 'Plan drywall sheets, finishing materials, and fasteners.'],
            'flooring' => ['Flooring Calculators', 'flooring', 'Plan flooring coverage, waste, and underlayment.'],
            'tile' => ['Tile Calculators', 'tile', 'Plan tile boxes and theoretical grout quantities.'],
            'outdoor' => ['Paver Calculators', 'pavers', 'Plan paver base and bedding material quantities.'],
            'insulation' => ['Insulation Calculators', 'insulation', 'Plan product-specific insulation bag quantities.'],
            'driveway' => ['Driveway Calculators', 'driveway', 'Plan driveway aggregate material quantities.'],
        ];
        $result = [];
        foreach ($records as $key => [$name, $slug, $summary]) {
            $result[$key] = CalculatorCategory::query()->firstOrCreate(['key' => $key], [
                'name' => $name, 'slug' => $slug, 'summary' => $summary,
                'content_schema_version' => '1.0.0',
                'content_json' => ['version' => '1.0.0', 'blocks' => [['type' => 'paragraph', 'text' => $summary]]],
                'seo_title' => $name, 'meta_description' => $summary,
                'status' => 'published', 'published_at' => now(),
            ]);
        }

        return $result;
    }

    /** @return array<string, Source> */
    private function sources(): array
    {
        $records = [
            'stage8_internal' => ['Project calculation documentation', 'Stage 8 formula documentation', 'docs/calculators/stage-8-formula-source-matrix.md', null, '1.0.0', 'Documented estimator geometry; no external numeric default.'],
            'quikrete_calculator' => ['QUIKRETE', 'Concrete Calculator', 'QUIKRETE Concrete Calculator', 'https://www.quikrete.com/calculator/main.asp', 'retrieved-2026-09-23', 'Product-specific concrete volume and yield planning.'],
            'awc_dca6_2015' => ['American Wood Council', 'DCA 6-2015', 'Prescriptive Residential Wood Deck Construction Guide based on 2015 IRC', 'https://awc.org/wp-content/uploads/2022/02/AWC-DCA62015-DeckGuide-1804.pdf', 'DCA6-2015', 'Limited residential wood-deck context; this product does not apply its structural tables.'],
            'simpson_deck_tips_2026' => ['Simpson Strong-Tie', 'Deck Construction and Fastening Tips', 'Deck Construction and Fastening Tips', 'https://www.strongtie.com/products/fastening-systems/technical-notes/deck-tips', 'retrieved-2026-09-23', 'Fastening cautions and requirement to follow the selected deck-board system.'],
            'usg_j371_stage8' => ['United States Gypsum Company', 'USG Sheetrock Installation and Finishing Guide', 'J371 Installation and Finishing Guide', 'https://www.usg.com/content/dam/USG/pdpmovedocuments/sheetrock-gypsum-panels-installation-guide-en-J371.pdf', 'J371', 'USG product guidance; coverage figures are approximate and system-specific.'],
            'schluter_ditra_6_1' => ['Schluter Systems', 'Schluter-DITRA product data sheet', 'Product data sheet 6.1', 'https://assets.schluter.com/asset/570120892212/document_pqkkvhonrl1679s5sv1vfhp70l/schlueter_db_6_1_ditra_uk?content-disposition=inline', '6.1', 'Product-system context only; package coverage remains user supplied.'],
            'mapei_flexcolor_cq_2026' => ['MAPEI', 'MAPEI Flexcolor CQ technical data sheet', 'Flexcolor CQ approximate coverage tables', 'https://cdnmedia.mapei.com/docs/librariesprovider33/products-documents/1_3000066-mapei-flexcolor-cq-eng-usa_399981e0f05c40be9765686b2a894d78.pdf?sfvrsn=b70f8287_0', 'retrieved-2026-09-23', 'Product-specific approximate coverage; theoretical calculator volume is not guaranteed coverage.'],
            'belgard_install_2025' => ['Belgard', 'Paving Systems Installation Guide', 'BEL24-D-298050 Paving Systems Installation Guide', 'https://www.belgard.com/wp-content/uploads/2025/05/Product-Installation-Guide_WEB_BEL24-D-298050.pdf', '2025', 'Conventional paver-system context; depth must be confirmed for the selected project.'],
            'owens_procat_10019483' => ['Owens Corning', 'ProCat Professional Loosefill Insulation System', 'Product Data Sheet, Pub. No. 10019483-I', 'https://ww2.owenscorning.com/procat/docs/10019483ProCatInsulationDataSheet.pdf', '10019483-I', 'ProCat-specific R-value, thickness, and coverage relationship.'],
            'fhwa_gravel_2015' => ['Federal Highway Administration', 'Gravel Roads Construction & Maintenance Guide', 'Gravel Roads Construction & Maintenance Guide, August 2015', 'https://www.fhwa.dot.gov/construction/library.cfm', '2015-08', 'Unpaved-road context showing design depends on site and loading; no residential depth preset.'],
        ];
        $result = [];
        foreach ($records as $key => [$publisher, $title, $citation, $url, $version, $applicability]) {
            $source = Source::query()->where('key', $key)->first();
            if ($source !== null) {
                if ($source->version !== $version || $source->publisher !== $publisher || $source->citation !== $citation) {
                    throw new LogicException("Stage 8 source {$key} has a versioned seed conflict.");
                }
                $result[$key] = $source;

                continue;
            }
            $result[$key] = Source::query()->create([
                'key' => $key, 'publisher' => $publisher, 'title' => $title, 'citation' => $citation,
                'source_type' => $url === null ? 'internal_documentation' : 'official_guidance',
                'jurisdiction' => 'Source-specific; not a universal code rule', 'source_url' => $url,
                'retrieved_at' => '2026-09-23', 'version' => $version, 'applicability' => $applicability,
                'limitations_json' => ['Verify the current source, exact product, project documents, and local requirements.'],
                'status' => 'published', 'is_active' => true, 'published_at' => now(),
            ]);
        }

        return $result;
    }

    /** @return array<string, Material> */
    private function materials(): array
    {
        $records = [
            'fence_post_concrete' => ['Fence-post concrete', 'fence', 'm3'], 'fence_pickets' => ['Fence pickets', 'fence', 'count'],
            'privacy_fence_posts' => ['Privacy-fence posts', 'fence', 'count'], 'privacy_fence_infill' => ['Privacy-fence infill', 'fence', 'count'], 'privacy_fence_rails' => ['Privacy-fence rails', 'fence', 'count'],
            'deck_screws' => ['Deck screws', 'deck', 'count'], 'deck_joists' => ['Deck joists', 'deck', 'count'], 'deck_footings' => ['Deck footings', 'deck', 'count'],
            'drywall_joint_compound' => ['Drywall joint compound', 'drywall', 'm2'], 'drywall_tape' => ['Drywall tape', 'drywall', 'm'], 'ceiling_drywall_panels' => ['Ceiling drywall panels', 'drywall', 'count'],
            'flooring_material' => ['Flooring material', 'flooring', 'm2'], 'flooring_underlayment' => ['Flooring underlayment', 'flooring', 'm2'],
            'tile_grout' => ['Tile grout', 'tile', 'm3'], 'tile_boxes' => ['Tile', 'tile', 'm2'],
            'paver_bedding_sand' => ['Paver bedding sand', 'pavers', 'm3'], 'insulation_bags' => ['Insulation', 'insulation', 'm2'], 'driveway_gravel' => ['Driveway gravel', 'driveway', 'm3'],
        ];
        $result = [];
        foreach ($records as $key => [$name, $category, $unit]) {
            $result[$key] = Material::query()->firstOrCreate(['key' => $key], [
                'name' => $name, 'category' => $category, 'base_unit' => $unit,
                'attributes_json' => ['compatibility_key' => "{$key}@1"], 'status' => 'published', 'is_active' => true,
            ]);
        }

        return $result;
    }

    /** @return array<string, array<string, mixed>> */
    private function records(): array
    {
        return [
            'fence_post_concrete' => $this->record('fence', 'Fence Post Concrete Calculator', 'Estimate cylindrical post-hole concrete after subtracting post displacement.', 'Measure each hole and post diameter, depth, and count.', 'The engine subtracts post displacement from gross hole volume before applying the entered allowance.', 'This estimate does not design a footing or verify frost, soil, wind, utilities, or code requirements.', 'quikrete_calculator', ['fence_post_concrete']),
            'fence_picket_spacing' => $this->record('fence', 'Fence Picket Spacing Calculator', 'Plan whole pickets with equal clear gaps below an entered maximum.', 'Measure the clear run and actual picket width, then enter the allowed maximum gap.', 'The engine chooses a whole picket count and distributes remaining clear space equally.', 'Verify opening limits, fence design, product dimensions, and local safety requirements.', 'stage8_internal', ['fence_pickets']),
            'privacy_fence' => $this->record('fence', 'Privacy Fence Calculator', 'Estimate posts, panels or pickets, rails, and concrete as separate materials.', 'Measure the run and choose project-approved post spacing and infill dimensions.', 'The engine creates whole bays, then counts each material independently.', 'This is not a wind, structural, footing, property-line, or utility design.', 'quikrete_calculator', ['privacy_fence_posts', 'privacy_fence_infill', 'privacy_fence_rails', 'fence_post_concrete']),
            'deck_screw' => $this->record('deck', 'Deck Screw Calculator', 'Estimate screws from board rows, support lines, and explicit screws per crossing.', 'Enter deck, board, gap, joist, fastening, and allowance measurements from the selected system.', 'The engine counts orthogonal board/support crossings and applies the explicit fastening quantity.', 'Verify fastener type, corrosion resistance, diagonal layouts, and manufacturer instructions.', 'simpson_deck_tips_2026', ['deck_screws']),
            'deck_joist' => $this->record('deck', 'Deck Joist Calculator', 'Plan joist count, equalized spacing, and linear material.', 'Use spacing already approved for the project and enter the deck width and joist length.', 'The engine divides the width into whole intervals no greater than the entered maximum.', 'The calculator does not select species, grade, size, span, loads, beams, ledgers, or connections.', 'awc_dca6_2015', ['deck_joists']),
            'deck_footing' => $this->record('deck', 'Deck Footing Calculator', 'Count a rectangular footing grid from approved project spacing.', 'Enter deck dimensions and row/column spacing from the project design.', 'The engine rounds each axis to whole intervals and multiplies the resulting grid lines.', 'No footing diameter, depth, bearing, frost, load, or structural capacity is designed.', 'awc_dca6_2015', ['deck_footings']),
            'drywall_mud' => $this->record('drywall', 'Drywall Mud Calculator', 'Estimate joint-compound containers using explicit coverage and application factor.', 'Measure net drywall area and use coverage for the exact compound and finish approach.', 'The engine applies the entered coat/application factor and allowance before package rounding.', 'Actual use varies with joints, corners, finish level, tools, substrate, and technique.', 'usg_j371_stage8', ['drywall_joint_compound']),
            'drywall_tape' => $this->record('drywall', 'Drywall Tape Calculator', 'Estimate tape from measured butt, tapered, and corner joint length.', 'Measure every tapeable joint and enter the selected roll length.', 'The engine applies the explicit allowance and rounds only when a roll length is supplied.', 'Verify tape/compound compatibility, overlaps, repairs, corners, and tested assemblies.', 'usg_j371_stage8', ['drywall_tape']),
            'ceiling_drywall' => $this->record('drywall', 'Ceiling Drywall Calculator', 'Estimate whole ceiling sheets from net area and actual sheet dimensions.', 'Measure ceiling area and exclusions, then enter sheet size and allowance.', 'The engine divides adjusted coverage by actual sheet area and rounds up.', 'This does not approve framing, fasteners, sag, fire, acoustic, moisture, or tested assemblies.', 'usg_j371_stage8', ['ceiling_drywall_panels']),
            'flooring_waste' => $this->record('flooring', 'Flooring Waste Calculator', 'Separate installed area, explicit waste, and optional package purchase quantity.', 'Measure included and excluded area and choose the allowance for the actual layout.', 'The engine adds only the entered waste and keeps required and purchased coverage separate.', 'Pattern, direction, cuts, defects, lots, spares, and return policies affect actual waste.', 'stage8_internal', ['flooring_material']),
            'underlayment' => $this->record('flooring', 'Underlayment Calculator', 'Estimate rolls or packages from net area and product-specific coverage.', 'Measure floor area and enter the product coverage plus overlap/waste allowance.', 'The engine applies the entered allowance and rounds up to whole packages.', 'Verify substrate, seams, waterproofing, adhesives, movement joints, and system instructions.', 'schluter_ditra_6_1', ['flooring_underlayment']),
            'tile_grout' => $this->record('tile', 'Tile Grout Calculator', 'Estimate theoretical grout-joint volume from tile and joint geometry.', 'Enter tiled area, tile length/width, joint width/depth, and exact product capacity.', 'The engine models a repeating tile/joint cell without double-counting intersections.', 'Theoretical volume is not guaranteed coverage; verify the exact grout data and application.', 'mapei_flexcolor_cq_2026', ['tile_grout']),
            'tile_box' => $this->record('tile', 'Tile Box Calculator', 'Estimate net tile area, waste, whole boxes, purchased coverage, and surplus.', 'Measure included/excluded area and use coverage printed on the exact carton.', 'The engine applies explicit waste and rounds required area up to whole boxes.', 'Pattern, cuts, breakage, shade/caliber lots, spares, substrate, and returns affect purchase.', 'stage8_internal', ['tile_boxes']),
            'paver_sand' => $this->record('outdoor', 'Paver Sand Calculator', 'Estimate compacted, loose, waste, and purchase bedding-sand volume.', 'Measure net paved area and confirm depth, loose multiplier, and supplier package data.', 'The engine keeps compacted design volume separate from loose purchase volume.', 'Verify paving system, material, drainage, base, compaction, and local site conditions.', 'belgard_install_2025', ['paver_bedding_sand']),
            'insulation_bags' => $this->record('insulation', 'Insulation Bags Calculator', 'Estimate bags from product coverage at the entered R-value and thickness.', 'Use coverage and minimum thickness printed for the exact product and target R-value.', 'The engine applies area allowance and rounds to whole bags using that product coverage.', 'No installed R-value is guaranteed; avoid gaps, compression, voids, and unsafe clearances.', 'owens_procat_10019483', ['insulation_bags']),
            'gravel_driveway' => $this->record('driveway', 'Gravel Driveway Calculator', 'Estimate compacted, loose, waste, volume, and optional mass for driveway gravel.', 'Measure area and confirm depth, compaction/loose multiplier, and supplier density.', 'The engine separates compacted design volume from purchase-state loose material.', 'This is not pavement design; verify subgrade, drainage, frost, loading, gradation, and permits.', 'fhwa_gravel_2015', ['driveway_gravel']),
        ];
    }

    /** @return array<string, mixed> */
    private function record(string $category, string $title, string $summary, string $measurements, string $method, string $limitation, string $source, array $materials): array
    {
        return compact('category', 'title', 'summary', 'measurements', 'method', 'limitation', 'source', 'materials') + [
            'meta' => $summary.' Includes Imperial/Metric inputs, method, assumptions, warnings, packages, cost, and Project integration.',
        ];
    }

    /** @param array<string, mixed> $record
     * @return array{version: string, blocks: list<array<string, mixed>>}
     */
    private function content(array $record): array
    {
        return ['version' => '1.0.0', 'blocks' => [
            ['type' => 'steps', 'eyebrow' => 'Measurements', 'heading' => 'Use project and product-specific inputs', 'items' => [$record['measurements'], 'Choose Imperial or Metric and keep every measurement in the selected unit system.', 'Use package capacity and price only from the exact product or supplier.']],
            ['type' => 'section', 'eyebrow' => 'Method', 'heading' => 'How the estimate is calculated', 'paragraphs' => [$record['method']], 'items' => ['Required quantity remains separate from rounded purchase quantity.', 'No hidden waste, yield, density, spacing, or price is applied.', 'The TypeScript Calculator Core is the only executable formula source.']],
            ['type' => 'notice', 'heading' => 'Estimate and applicability warning', 'text' => $record['limitation']],
            ['type' => 'section', 'eyebrow' => 'Before buying', 'heading' => 'Verify the result', 'paragraphs' => ['Check current manufacturer instructions, design documents, site conditions, supplier units, and local requirements.'], 'items' => ['Re-measure critical dimensions.', 'Confirm product coverage or yield.', 'Keep a record of the assumptions shown with the result.']],
        ]];
    }

    private function relatedLinks(): void
    {
        $published = Calculator::query()->published()->orderBy('key')->get();
        foreach ($published->groupBy('calculator_category_id') as $group) {
            $items = $group->values();
            foreach ($items as $index => $source) {
                $target = $items->count() > 1
                    ? $items[($index + 1) % $items->count()]
                    : $published->first(fn (Calculator $candidate) => ! $candidate->is($source));
                if (! $target instanceof Calculator) {
                    continue;
                }
                InternalLink::query()->firstOrCreate([
                    'source_type' => Calculator::class, 'source_id' => $source->getKey(),
                    'target_type' => Calculator::class, 'target_id' => $target->getKey(), 'relationship' => 'related',
                ], ['anchor_text' => $target->title, 'sort_order' => 0, 'is_active' => true]);
            }
        }
    }
}
