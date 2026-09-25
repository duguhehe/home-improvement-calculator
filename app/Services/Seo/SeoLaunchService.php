<?php

namespace App\Services\Seo;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\Guide;
use App\Models\InternalLink;
use App\Models\Redirect;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Route;

class SeoLaunchService
{
    public function __construct(private readonly StructuredDataService $structuredData) {}

    /** @return Collection<int, array{type: string, path: string, title: string, description: string, h1: string, updated_at: mixed, model: Model|null}> */
    public function indexableEntries(): Collection
    {
        $entries = collect([[
            'type' => 'home',
            'path' => config('seo.home.path'),
            'title' => config('seo.home.title'),
            'description' => config('seo.home.description'),
            'h1' => 'Turn project measurements into a practical materials plan.',
            'updated_at' => null,
            'model' => null,
        ]]);

        foreach (config('seo.hubs') as $key => $definition) {
            $hub = CalculatorCategory::query()->published()->where('key', $key)->first();
            if ($hub !== null) {
                $entries->push($this->entry('hub', $definition['path'], $hub->seo_title, $hub->meta_description, $hub->name, $hub));
            }
        }
        Calculator::query()->published()->where('indexing_status', 'index')->orderBy('path')->get()->each(
            fn (Calculator $calculator) => $entries->push($this->entry('calculator', $calculator->path, $calculator->seo_title, $calculator->meta_description, $calculator->h1, $calculator)),
        );
        foreach (array_keys(config('seo.guides')) as $key) {
            $guide = Guide::query()->published()->where('indexing_status', 'index')->where('key', $key)->first();
            if ($guide !== null) {
                $entries->push($this->entry('guide', $guide->path, $guide->seo_title, $guide->meta_description, $guide->title, $guide));
            }
        }

        return $entries->sortBy('path')->values();
    }

    public function hubDefinitionForCalculator(string $calculatorKey): ?array
    {
        foreach (config('seo.hubs') as $key => $definition) {
            if (in_array($calculatorKey, $definition['calculator_keys'], true)) {
                return ['key' => $key] + $definition;
            }
        }

        return null;
    }

    public function hubPath(string $hubKey): ?string
    {
        return config("seo.hubs.{$hubKey}.path");
    }

    public function targetPath(Model $target): ?string
    {
        return match (true) {
            $target instanceof Calculator => $target->path,
            $target instanceof Guide => $target->path,
            $target instanceof CalculatorCategory => $this->hubPath($target->key),
            default => null,
        };
    }

    /** @param list<string>|null $relationships
     * @return Collection<int, array{relationship: string, anchor: string, path: string, target_key: string}>
     */
    public function linksFor(Model $source, ?array $relationships = null): Collection
    {
        return InternalLink::query()
            ->with('target')
            ->where('source_type', $source::class)
            ->where('source_id', $source->getKey())
            ->where('is_active', true)
            ->when($relationships !== null, fn ($query) => $query->whereIn('relationship', $relationships))
            ->orderBy('sort_order')
            ->get()
            ->map(function (InternalLink $link): ?array {
                $path = $link->target instanceof Model ? $this->targetPath($link->target) : null;

                $targetKey = $link->target instanceof Model ? $link->target->getAttribute('key') : null;

                return $path === null || ! is_string($targetKey) ? null : [
                    'relationship' => $link->relationship,
                    'anchor' => $link->anchor_text,
                    'path' => $path,
                    'target_key' => $targetKey,
                ];
            })
            ->filter()
            ->values();
    }

    /** @return array{valid: bool, issues: list<string>, urls: int, calculators: int, hubs: int, guides: int, links: int, structured_data: int} */
    public function validate(): array
    {
        $issues = [];
        $hubDefinitions = config('seo.hubs');
        $guideDefinitions = config('seo.guides');
        $configuredCalculatorKeys = collect($hubDefinitions)->flatMap(fn (array $hub) => $hub['calculator_keys'])->values();
        if (count($hubDefinitions) !== 5) {
            $issues[] = 'The launch registry must contain exactly five hubs.';
        }
        if (count($guideDefinitions) !== 5) {
            $issues[] = 'The launch registry must contain exactly five guides.';
        }
        if ($configuredCalculatorKeys->count() !== 20 || $configuredCalculatorKeys->unique()->count() !== 20) {
            $issues[] = 'The five launch hubs must cover exactly 20 unique calculators.';
        }

        $calculators = Calculator::query()->published()->where('indexing_status', 'index')->get()->keyBy('key');
        if ($calculators->count() !== 20 || $configuredCalculatorKeys->diff($calculators->keys())->isNotEmpty() || $calculators->keys()->diff($configuredCalculatorKeys)->isNotEmpty()) {
            $issues[] = 'The published indexable calculator catalog must match the configured 20-calculator launch set.';
        }

        $hubs = CalculatorCategory::query()->whereIn('key', array_keys($hubDefinitions))->get()->keyBy('key');
        foreach ($hubDefinitions as $key => $definition) {
            $hub = $hubs->get($key);
            if (! $hub instanceof CalculatorCategory || $hub->status !== 'published' || $hub->published_at === null) {
                $issues[] = "Hub {$key} is not published.";

                continue;
            }
            if ('/'.trim($hub->slug, '/').'/' !== $definition['path']) {
                $issues[] = "Hub {$key} slug does not match its canonical path.";
            }
            if (count($hub->content_json['blocks'] ?? []) < 4) {
                $issues[] = "Hub {$key} is too thin for launch.";
            }
        }

        $guides = Guide::query()->whereIn('key', array_keys($guideDefinitions))->get()->keyBy('key');
        foreach ($guideDefinitions as $key => $path) {
            $guide = $guides->get($key);
            if (! $guide instanceof Guide || $guide->status !== 'published' || $guide->published_at === null || $guide->indexing_status !== 'index') {
                $issues[] = "Guide {$key} is not published and indexable.";

                continue;
            }
            if ($guide->path !== $path) {
                $issues[] = "Guide {$key} path does not match its canonical registry path.";
            }
            $blocks = collect($guide->content_json['blocks'] ?? []);
            if ($blocks->count() < 8 || ! $blocks->contains('type', 'diagram') || ! $blocks->contains(fn (array $block) => ($block['heading'] ?? null) === 'Worked example')) {
                $issues[] = "Guide {$key} lacks substantial content, a diagram, or a worked example.";
            }
        }

        $entries = $this->indexableEntries();
        $paths = $entries->pluck('path');
        foreach ($entries as $entry) {
            foreach (['title', 'description', 'h1'] as $field) {
                if (trim((string) $entry[$field]) === '') {
                    $issues[] = "{$entry['path']} is missing {$field}.";
                }
            }
            if (! $this->validCanonicalPath($entry['path'])) {
                $issues[] = "{$entry['path']} is not a lowercase trailing-slash canonical path.";
            }
            try {
                $route = Route::getRoutes()->match(Request::create($entry['path'], 'GET'));
                $expectedPrefix = match ($entry['type']) {
                    'home' => 'home',
                    'hub' => 'categories.',
                    'guide' => 'guides.',
                    'calculator' => 'calculators.',
                };
                if (! str_starts_with((string) $route->getName(), $expectedPrefix)) {
                    $issues[] = "{$entry['path']} does not resolve to its expected public route.";
                }
            } catch (\Throwable) {
                $issues[] = "{$entry['path']} has no resolvable public route.";
            }
        }
        if ($paths->unique()->count() !== $paths->count()) {
            $issues[] = 'Indexable pages contain duplicate canonical paths.';
        }
        if ($entries->pluck('title')->unique()->count() !== $entries->count()) {
            $issues[] = 'Indexable pages contain duplicate SEO titles.';
        }
        foreach (config('seo.private_prefixes') as $privatePrefix) {
            if ($paths->contains(fn (string $path) => $path === $privatePrefix || str_starts_with($path, rtrim($privatePrefix, '/').'/'))) {
                $issues[] = "Private prefix {$privatePrefix} leaked into the indexable launch set.";
            }
        }
        $range = config('seo.indexable_url_range');
        if ($entries->count() < $range['minimum'] || $entries->count() > $range['maximum']) {
            $issues[] = "The indexable launch footprint ({$entries->count()}) is outside the configured 30-35 URL range.";
        }
        $sitemap = view('sitemap', ['entries' => $entries])->render();
        preg_match_all('#<loc>([^<]+)</loc>#', $sitemap, $sitemapMatches);
        $expectedLocations = $paths->map(fn (string $path) => $this->structuredData->absolute($path))->sort()->values()->all();
        $actualLocations = collect($sitemapMatches[1] ?? [])->map(fn (string $location) => html_entity_decode($location, ENT_QUOTES | ENT_XML1))->sort()->values()->all();
        if ($actualLocations !== $expectedLocations) {
            $issues[] = 'The XML sitemap does not exactly match the indexable canonical launch set.';
        }

        $inbound = collect($hubDefinitions)->pluck('path')->merge(collect($guideDefinitions)->values());
        $activeLinks = InternalLink::query()->with('target')->where('is_active', true)->get();
        foreach ($activeLinks as $link) {
            $targetPath = $link->target instanceof Model ? $this->targetPath($link->target) : null;
            if ($targetPath === null) {
                $issues[] = "Internal link {$link->getKey()} has an unsupported or missing target.";
            } elseif (! $paths->contains($targetPath)) {
                $issues[] = "Internal link {$link->getKey()} targets non-indexable path {$targetPath}.";
            } else {
                $inbound->push($targetPath);
            }
        }
        foreach ($paths->reject(fn (string $path) => $path === '/') as $path) {
            if (! $inbound->contains($path)) {
                $issues[] = "Indexable path {$path} is orphaned.";
            }
        }

        foreach ($calculators as $calculator) {
            $relationships = $this->linksFor($calculator)->groupBy('relationship');
            if (($relationships->get('parent_hub')?->count() ?? 0) !== 1) {
                $issues[] = "{$calculator->key} requires exactly one parent hub link.";
            }
            if (($relationships->get('related_calculator')?->count() ?? 0) < 2) {
                $issues[] = "{$calculator->key} requires at least two related calculator links.";
            }
            if (($relationships->get('related_guide')?->count() ?? 0) < 1 || ($relationships->get('next_step')?->count() ?? 0) < 1) {
                $issues[] = "{$calculator->key} requires a guide and next-step link.";
            }
        }

        $redirects = Redirect::query()->where('is_active', true)->get();
        foreach ($redirects as $redirect) {
            $normalizedSource = $this->normalizePath($redirect->source_path);
            if ($paths->contains(fn (string $path) => $this->normalizePath($path) === $normalizedSource)) {
                $issues[] = "Redirect source {$redirect->source_path} conflicts with an indexable canonical.";
            }
            if ($redirects->contains(fn (Redirect $candidate) => $this->normalizePath($candidate->source_path) === $this->normalizePath($redirect->destination_path))) {
                $issues[] = "Redirect {$redirect->source_path} creates a chain.";
            }
            if (! $paths->contains($redirect->destination_path)) {
                $issues[] = "Redirect {$redirect->source_path} does not end at an indexable canonical.";
            }
        }

        $structuredCount = 0;
        foreach ($entries as $entry) {
            $document = match ($entry['type']) {
                'home' => $this->structuredData->home(),
                'calculator' => $this->calculatorStructuredData($entry['model']),
                'hub' => $this->hubStructuredData($entry['model'], $calculators),
                'guide' => $this->guideStructuredData($entry['model']),
            };
            try {
                json_encode($document, JSON_THROW_ON_ERROR);
                if (($document['@context'] ?? null) !== 'https://schema.org' || empty($document['@graph'])) {
                    $issues[] = "{$entry['path']} structured data lacks a schema context or graph.";
                }
                $structuredCount++;
            } catch (\JsonException) {
                $issues[] = "{$entry['path']} structured data is not serializable.";
            }
        }

        return [
            'valid' => $issues === [],
            'issues' => $issues,
            'urls' => $entries->count(),
            'calculators' => $calculators->count(),
            'hubs' => $hubs->where('status', 'published')->count(),
            'guides' => $guides->where('status', 'published')->where('indexing_status', 'index')->count(),
            'links' => $activeLinks->count(),
            'structured_data' => $structuredCount,
        ];
    }

    /** @return array{type: string, path: string, title: string, description: string, h1: string, updated_at: mixed, model: Model} */
    private function entry(string $type, string $path, string $title, string $description, string $h1, Model $model): array
    {
        return compact('type', 'path', 'title', 'description', 'h1') + ['updated_at' => $model->updated_at, 'model' => $model];
    }

    private function validCanonicalPath(string $path): bool
    {
        return $path === '/' || (str_starts_with($path, '/') && str_ends_with($path, '/') && $path === strtolower($path) && ! str_contains($path, '?') && ! str_contains($path, '#') && ! str_contains($path, '//'));
    }

    private function normalizePath(string $path): string
    {
        $normalized = '/'.trim($path, '/');

        return $normalized === '' ? '/' : $normalized;
    }

    /** @return array<string, mixed> */
    private function calculatorStructuredData(Calculator $calculator): array
    {
        $hub = $this->hubDefinitionForCalculator($calculator->key);

        return $this->structuredData->calculator($calculator, [
            ['name' => 'Home', 'path' => '/'],
            ['name' => $calculator->category->name, 'path' => $hub['path'] ?? '/'],
            ['name' => $calculator->h1, 'path' => $calculator->path],
        ]);
    }

    /** @param Collection<string, Calculator> $calculators
     * @return array<string, mixed>
     */
    private function hubStructuredData(CalculatorCategory $hub, Collection $calculators): array
    {
        $definition = config("seo.hubs.{$hub->key}");
        $hubCalculators = collect($definition['calculator_keys'])
            ->map(fn (string $key) => $calculators->get($key))
            ->filter()
            ->values();

        return $this->structuredData->hub($hub, $hubCalculators, [
            ['name' => 'Home', 'path' => '/'],
            ['name' => $hub->name, 'path' => $definition['path']],
        ], $definition['path']);
    }

    /** @return array<string, mixed> */
    private function guideStructuredData(Guide $guide): array
    {
        $hubPath = $this->hubPath($guide->category->key);

        return $this->structuredData->guide($guide, [
            ['name' => 'Home', 'path' => '/'],
            ['name' => $guide->category->name, 'path' => $hubPath ?? '/'],
            ['name' => $guide->title, 'path' => $guide->path],
        ]);
    }
}
