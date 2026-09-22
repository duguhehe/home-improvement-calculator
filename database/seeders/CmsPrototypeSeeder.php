<?php

namespace Database\Seeders;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\CalculatorRuleSet;
use App\Models\Material;
use App\Models\Source;
use App\Services\CalculatorManifestService;
use App\Services\CalculatorPublicationService;
use App\Services\JsonDataComparator;
use App\Services\StructuredContentService;
use Illuminate\Contracts\Support\Arrayable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use LogicException;

class CmsPrototypeSeeder extends Seeder
{
    private const SEED_VERSION = '1.0.0';

    public function run(): void
    {
        $manifest = app(CalculatorManifestService::class)->load();
        $content = app(StructuredContentService::class);
        $publication = app(CalculatorPublicationService::class);

        $categories = $this->seedCategories();
        $this->seedManifestSourcesAndRules($manifest);
        $internalSources = $this->seedInternalSources();
        $materials = $this->seedMaterials();

        foreach ($this->prototypeRecords() as $key => $record) {
            $definition = collect($manifest['definitions'])->firstWhere('key', $key);
            if (! is_array($definition)) {
                throw new LogicException("Definition {$key} is missing from the manifest.");
            }
            $content->assertValid($record['content_json']);
            $payload = [
                'calculator_category_id' => $categories[$record['category']]->getKey(),
                'key' => $key,
                'title' => $record['title'],
                'slug' => trim(basename(rtrim($definition['route'], '/'))),
                'path' => $definition['route'],
                'short_description' => $record['short_description'],
                'definition_key' => $definition['key'],
                'definition_version' => $definition['version'],
                'formula_key' => $definition['formula']['identifier'],
                'formula_version' => $definition['formula']['version'],
                'default_unit_system' => 'imperial',
                'supported_unit_systems' => ['imperial', 'metric'],
                'content_schema_version' => '1.0.0',
                'content_json' => $record['content_json'],
                'status' => 'draft',
                'indexing_status' => 'noindex',
                'seo_title' => $record['seo_title'],
                'meta_description' => $record['meta_description'],
                'h1' => $record['title'],
                'seed_version' => self::SEED_VERSION,
            ];
            $seedHash = $this->hash($payload);
            $existing = Calculator::query()->where('key', $key)->first();
            if ($existing !== null) {
                if ($existing->seed_version !== self::SEED_VERSION) {
                    throw new LogicException("Prototype {$key} has a seed-version conflict; migrate it explicitly.");
                }
                if (! hash_equals((string) $existing->seed_payload_hash, $seedHash)) {
                    throw new LogicException("Prototype {$key} seed payload changed without a version bump.");
                }

                continue;
            }

            $calculator = Calculator::query()->create([...$payload, 'seed_payload_hash' => $seedHash]);
            $sourceId = $record['source_key'] === 'internal'
                ? $internalSources[$key]->getKey()
                : Source::query()->where('key', $record['source_key'])->sole()->getKey();
            $calculator->sources()->sync([
                $sourceId => ['is_required' => true, 'sort_order' => 0],
            ]);
            $requiredRules = collect($definition['requiredRules'] ?? []);
            $ruleSync = [];
            foreach ($requiredRules as $rule) {
                $ruleModel = CalculatorRuleSet::query()->where('key', $rule['key'])->where('version', $rule['version'])->sole();
                $ruleSync[$ruleModel->getKey()] = ['is_required' => true];
            }
            $calculator->ruleSets()->sync($ruleSync);
            $calculator->materials()->sync(collect($record['materials'])->mapWithKeys(
                fn (string $materialKey) => [$materials[$materialKey]->getKey() => ['is_required' => false]],
            )->all());
            $publication->publish($calculator, null);
        }
    }

    /** @return array<string, CalculatorCategory> */
    private function seedCategories(): array
    {
        $records = [
            'fence' => ['name' => 'Fence Calculators', 'slug' => 'fence', 'summary' => 'Plan fence layout and material quantities.'],
            'flooring' => ['name' => 'Flooring Calculators', 'slug' => 'flooring', 'summary' => 'Plan flooring coverage, packages, and waste.'],
            'drywall' => ['name' => 'Drywall Calculators', 'slug' => 'drywall', 'summary' => 'Plan drywall materials and fastening estimates.'],
            'outdoor' => ['name' => 'Outdoor Materials Calculators', 'slug' => 'pavers', 'summary' => 'Plan paver, base, and outdoor material quantities.'],
        ];
        $result = [];
        foreach ($records as $key => $record) {
            $result[$key] = CalculatorCategory::query()->firstOrCreate(['key' => $key], [
                ...$record,
                'content_schema_version' => '1.0.0',
                'content_json' => ['version' => '1.0.0', 'blocks' => [['type' => 'paragraph', 'text' => $record['summary']]]],
                'seo_title' => $record['name'],
                'meta_description' => $record['summary'],
                'status' => 'published',
                'published_at' => now(),
            ]);
        }

        return $result;
    }

    /** @param array<string, mixed> $manifest */
    private function seedManifestSourcesAndRules(array $manifest): void
    {
        $sourceModels = [];
        foreach (collect($manifest['rules'])->groupBy('sourceId') as $sourceId => $sourceRules) {
            $firstRule = $sourceRules->first();
            $sourceData = $firstRule['data']['source'];
            $citation = $sourceRules->pluck('data.source.citation')->unique()->sort()->implode(' | ');
            $sourcePayload = [
                'publisher' => $sourceData['publisher'],
                'title' => $citation,
                'citation' => $citation,
                'source_type' => $sourceData['sourceType'],
                'jurisdiction' => $sourceData['jurisdiction'],
                'source_url' => $sourceData['url'] ?? null,
                'retrieved_at' => $sourceData['retrievedDate'] ?? null,
                'effective_at' => $sourceData['effectiveDate'] ?? null,
                'version' => $sourceRules->pluck('version')->unique()->sort()->implode('+'),
                'applicability' => 'See the attached versioned rule sets for scoped applicability.',
                'limitations_json' => ['Applicability and limitations are defined by each attached versioned rule set.'],
                'status' => 'published',
                'is_active' => true,
                'published_at' => now(),
            ];
            $source = Source::query()->where('key', $sourceId)->first();
            if ($source === null) {
                $source = Source::query()->create(['key' => $sourceId, ...$sourcePayload]);
            } elseif (! $this->sameSeedValues($source, $sourcePayload, ['published_at'])) {
                throw new LogicException("Source {$sourceId} changed without a versioned migration.");
            }
            $sourceModels[$sourceId] = $source;
        }

        foreach ($manifest['rules'] as $manifestRule) {
            $data = $manifestRule['data'];
            $source = $sourceModels[$manifestRule['sourceId']];
            $ruleIdentity = [
                'key' => $manifestRule['key'],
                'version' => $manifestRule['version'],
            ];
            $rulePayload = [
                'source_id' => $source->getKey(),
                'schema_version' => $manifestRule['schemaVersion'],
                'status' => 'published',
                'applicability_json' => [
                    'installation_type' => $data['installationType'] ?? null,
                    'application_types' => $data['applicationTypes'] ?? [],
                    'layer_type' => $data['layerType'] ?? null,
                ],
                'rules_json' => $data,
                'is_active' => true,
                'published_at' => now(),
            ];
            $rule = CalculatorRuleSet::query()->where($ruleIdentity)->first();
            if ($rule === null) {
                CalculatorRuleSet::query()->create([...$ruleIdentity, ...$rulePayload]);
            } elseif (! $this->sameSeedValues($rule, $rulePayload, ['published_at'])) {
                throw new LogicException("Rule {$manifestRule['key']}@{$manifestRule['version']} changed without a version bump.");
            }
        }
    }

    /** @return array<string, Source> */
    private function seedInternalSources(): array
    {
        $records = [
            'fence_post_spacing' => ['key' => 'fence_spacing_formula_documentation', 'title' => 'Fence Post Spacing formula documentation', 'citation' => 'docs/calculators/fence-post-spacing.md'],
            'flooring_box' => ['key' => 'flooring_box_formula_documentation', 'title' => 'Flooring Box formula documentation', 'citation' => 'docs/calculators/flooring-box.md'],
        ];
        $result = [];
        foreach ($records as $calculatorKey => $record) {
            $result[$calculatorKey] = Source::query()->firstOrCreate(['key' => $record['key']], [
                'publisher' => 'Project calculation documentation',
                'title' => $record['title'],
                'citation' => $record['citation'],
                'source_type' => 'internal_documentation',
                'jurisdiction' => 'Not jurisdictional; documented estimator methodology',
                'version' => '1.0.0',
                'applicability' => 'The code-owned calculator definition and formula documentation.',
                'limitations_json' => ['This source documents estimator behavior and is not a building-code or manufacturer rule.'],
                'status' => 'published',
                'is_active' => true,
                'published_at' => now(),
            ]);
        }

        return $result;
    }

    /** @return array<string, Material> */
    private function seedMaterials(): array
    {
        $records = [
            'fence_posts' => ['name' => 'Fence posts', 'category' => 'fence', 'base_unit' => 'count'],
            'flooring_boxes' => ['name' => 'Flooring', 'category' => 'flooring', 'base_unit' => 'm2'],
            'drywall_screws' => ['name' => 'Drywall screws', 'category' => 'drywall', 'base_unit' => 'count'],
            'aggregate_base' => ['name' => 'Aggregate base', 'category' => 'pavers', 'base_unit' => 'm3'],
            'bedding_sand' => ['name' => 'Bedding sand', 'category' => 'pavers', 'base_unit' => 'm3'],
        ];
        $result = [];
        foreach ($records as $key => $record) {
            $result[$key] = Material::query()->firstOrCreate(['key' => $key], [
                ...$record,
                'attributes_json' => [],
                'status' => 'published',
                'is_active' => true,
            ]);
        }

        return $result;
    }

    /** @return array<string, array<string, mixed>> */
    private function prototypeRecords(): array
    {
        return [
            'fence_post_spacing' => [
                'category' => 'fence', 'title' => 'Fence Post Spacing Calculator',
                'short_description' => 'Plan equal post spacing across one or more fence runs without exceeding a selected maximum.',
                'seo_title' => 'Fence Post Spacing Calculator',
                'meta_description' => 'Plan equal fence post spacing, counts, shared corners, gate openings, and post positions.',
                'source_key' => 'internal', 'materials' => ['fence_posts'],
                'content_json' => $this->content([
                    ['type' => 'steps', 'eyebrow' => 'How to use it', 'heading' => 'Measure each straight fence run', 'items' => ['Measure along the fence centerline and add every straight segment.', 'Enter the project-specific maximum spacing.', 'Mark connected runs that share a physical corner post.', 'Add gate openings, fixed obstacles, or known post positions when needed.']],
                    ['type' => 'notice', 'heading' => 'Before setting posts', 'text' => 'This is a layout estimate. Verify property lines, utilities, local requirements, structural design, gate hardware, and manufacturer instructions.'],
                    ['type' => 'section', 'eyebrow' => 'Method', 'heading' => 'Equal spacing below the maximum', 'paragraphs' => ['The TypeScript Calculator Core chooses whole intervals so actual spacing does not exceed the entered maximum, then reports every position from the segment start.'], 'items' => ['Straight centerline segments are assumed.', 'Shared physical corners are counted once.', 'The maximum spacing is a user input, not a universal rule.']],
                ]),
            ],
            'flooring_box' => [
                'category' => 'flooring', 'title' => 'Flooring Box Calculator',
                'short_description' => 'Estimate net area, waste, whole flooring boxes, purchased coverage, surplus, and optional cost.',
                'seo_title' => 'Flooring Box Calculator',
                'meta_description' => 'Estimate flooring area, user-selected waste, whole boxes, purchased coverage, surplus, and optional cost.',
                'source_key' => 'internal', 'materials' => ['flooring_boxes'],
                'content_json' => $this->content([
                    ['type' => 'steps', 'eyebrow' => 'How to use it', 'heading' => 'Measure every flooring area', 'items' => ['Add each rectangular room.', 'Subtract openings or no-floor zones.', 'Enter the waste allowance selected for the installation.', 'Use coverage from the exact product package.', 'Optionally enter price and currency.']],
                    ['type' => 'notice', 'heading' => 'Use product-specific coverage', 'text' => 'Confirm package coverage, pattern needs, breakage, matching lots, and return policies before buying.'],
                    ['type' => 'section', 'eyebrow' => 'Method', 'heading' => 'From net area to whole boxes', 'paragraphs' => ['The TypeScript Calculator Core totals included rectangles, subtracts exclusions, applies only the entered waste, and rounds purchase coverage up to whole boxes.'], 'items' => ['No product coverage or waste percentage is invented.', 'Required and purchased coverage remain separate.', 'Optional money uses integer minor units.']],
                ]),
            ],
            'drywall_screw' => [
                'category' => 'drywall', 'title' => 'Drywall Screw Calculator',
                'short_description' => 'Estimate drywall screws using sheet layout, separate edge and field rows, layers, openings, and sourced or custom rules.',
                'seo_title' => 'Drywall Screw Calculator',
                'meta_description' => 'Estimate drywall screws for walls, ceilings, or both with sourced rules, layers, package rounding, and optional cost.',
                'source_key' => 'usg_j371_rev_9_15', 'materials' => ['drywall_screws'],
                'content_json' => $this->content([
                    ['type' => 'notice', 'heading' => 'Estimate only', 'text' => 'This tool does not certify code compliance or approve an assembly. Verify current manufacturer instructions, design documents, and local requirements.'],
                    ['type' => 'steps', 'eyebrow' => 'How to use it', 'heading' => 'Describe the surfaces and fastening plan', 'items' => ['Choose wall, ceiling, or combined.', 'Enter surfaces and openings.', 'Enter actual sheet and framing details.', 'Use a sourced preset only when applicability matches, or enter a verified custom rule.', 'Optionally add package and cost inputs.']],
                    ['type' => 'section', 'eyebrow' => 'Grid method', 'heading' => 'Separate joint-side fastening rows', 'paragraphs' => ['The TypeScript Calculator Core counts unique edge and field positions. Adjacent panels retain separate edge-fastener rows even on a shared framing member.'], 'items' => ['Special, tested, fire-rated, and proprietary assemblies require separate verification.', 'Package size, price, currency, and allowance remain user inputs.']],
                    ['type' => 'source', 'heading' => 'USG single-layer product guidance', 'text' => 'The sourced presets use USG Sheetrock Brand Installation and Finishing Guide J371/rev. 9-15 and are not universal building-code rules.', 'link' => ['label' => 'Read the official USG guide', 'url' => 'https://www.usg.com/content/dam/USG_Marketing_Communications/united_states/product_promotional_materials/finished_assets/sheetrock-gypsum-panels-installation-guide-en-J371.pdf']],
                ]),
            ],
            'paver_base' => [
                'category' => 'outdoor', 'title' => 'Paver Base Calculator',
                'short_description' => 'Estimate independent compacted, loose, and purchase quantities for aggregate base and bedding layers.',
                'seo_title' => 'Paver Base Calculator',
                'meta_description' => 'Estimate compacted, loose, and purchase volumes for paver base and bedding with optional density, packages, and cost.',
                'source_key' => 'belgard_installation_guidelines_2026_09_18', 'materials' => ['aggregate_base', 'bedding_sand'],
                'content_json' => $this->content([
                    ['type' => 'notice', 'heading' => 'Material estimate — not a structural design.', 'text' => 'Final layer depth depends on soil, drainage, climate, frost, loading, the paving system, manufacturer instructions, and local requirements.'],
                    ['type' => 'steps', 'eyebrow' => 'How to use it', 'heading' => 'Define area, then confirm each layer', 'items' => ['Add project rectangles and exclusions.', 'Choose a sourced reference or custom inputs.', 'Review and confirm compacted depth.', 'Enter a supplier- or site-confirmed loose-volume multiplier.', 'Optionally add matching density, package capacity, and price.']],
                    ['type' => 'section', 'eyebrow' => 'Method', 'heading' => 'Each material remains independent', 'paragraphs' => ['The TypeScript Calculator Core calculates compacted, loose, waste, and purchase volume separately for each enabled layer. The calculator never converts a Proctor or relative-compaction percentage into a volume multiplier.'], 'items' => ['Density is optional and limited to purchase/loose bulk basis.', 'Driveways and special conditions require project-specific inputs.', 'Results are estimates, not guaranteed quantities or approvals.']],
                    ['type' => 'source', 'heading' => 'Belgard residential guidance', 'text' => 'The pedestrian reference records limited manufacturer guidance for conventional residential patios and walkways and still requires final-depth confirmation.', 'link' => ['label' => 'Review the official Belgard installation page', 'url' => 'https://www.belgard.com/plan-design/installation-beyond/installation/']],
                ]),
            ],
        ];
    }

    /** @param list<array<string, mixed>> $blocks
     * @return array{version: string, blocks: list<array<string, mixed>>}
     */
    private function content(array $blocks): array
    {
        return ['version' => '1.0.0', 'blocks' => $blocks];
    }

    /** @param array<string, mixed> $payload */
    private function hash(array $payload): string
    {
        return hash('sha256', json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    }

    /** @param array<string, mixed> $payload
     * @param  list<string>  $ignored
     */
    private function sameSeedValues(Model $model, array $payload, array $ignored = []): bool
    {
        foreach ($payload as $key => $value) {
            if (in_array($key, $ignored, true)) {
                continue;
            }
            $actual = $model->{$key};
            if ($actual instanceof Arrayable) {
                $actual = $actual->toArray();
            }
            if ($actual instanceof \DateTimeInterface && is_string($value)) {
                $actual = $actual->format('Y-m-d');
            }
            if (is_array($actual) && is_array($value) ? ! JsonDataComparator::same($actual, $value) : $actual !== $value) {
                return false;
            }
        }

        return true;
    }
}
