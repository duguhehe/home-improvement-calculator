<?php

namespace App\Services\Seo;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\Guide;
use Illuminate\Support\Collection;

class StructuredDataService
{
    /** @param list<array{name: string, path: string}> $breadcrumbs
     * @return array<string, mixed>
     */
    public function calculator(Calculator $calculator, array $breadcrumbs): array
    {
        return $this->document([
            $this->breadcrumbList($breadcrumbs),
            [
                '@type' => 'WebApplication',
                '@id' => $this->absolute($calculator->path).'#calculator',
                'name' => $calculator->h1,
                'description' => $calculator->meta_description,
                'url' => $this->absolute($calculator->path),
                'applicationCategory' => 'UtilitiesApplication',
                'operatingSystem' => 'Any',
                'isAccessibleForFree' => true,
            ],
        ]);
    }

    /** @param list<array{name: string, path: string}> $breadcrumbs */
    public function hub(CalculatorCategory $hub, Collection $calculators, array $breadcrumbs, string $path): array
    {
        return $this->document([
            $this->breadcrumbList($breadcrumbs),
            [
                '@type' => 'CollectionPage',
                '@id' => $this->absolute($path).'#collection',
                'name' => $hub->name,
                'description' => $hub->meta_description,
                'url' => $this->absolute($path),
                'mainEntity' => [
                    '@type' => 'ItemList',
                    'numberOfItems' => $calculators->count(),
                    'itemListElement' => $calculators->values()->map(fn (Calculator $calculator, int $index) => [
                        '@type' => 'ListItem',
                        'position' => $index + 1,
                        'name' => $calculator->title,
                        'url' => $this->absolute($calculator->path),
                    ])->all(),
                ],
            ],
        ]);
    }

    /** @param list<array{name: string, path: string}> $breadcrumbs */
    public function guide(Guide $guide, array $breadcrumbs): array
    {
        $page = [
            '@type' => 'WebPage',
            '@id' => $this->absolute($guide->path).'#webpage',
            'name' => $guide->title,
            'description' => $guide->meta_description,
            'url' => $this->absolute($guide->path),
            'mainEntityOfPage' => $this->absolute($guide->path),
        ];
        if ($guide->published_at !== null) {
            $page['datePublished'] = $guide->published_at->toAtomString();
        }
        if ($guide->updated_at !== null) {
            $page['dateModified'] = $guide->updated_at->toAtomString();
        }

        return $this->document([$this->breadcrumbList($breadcrumbs), $page]);
    }

    public function home(): array
    {
        return $this->document([[
            '@type' => 'WebSite',
            '@id' => $this->absolute('/').'#website',
            'name' => config('app.name'),
            'description' => config('seo.home.description'),
            'url' => $this->absolute('/'),
        ]]);
    }

    public function absolute(string $path): string
    {
        return rtrim((string) config('app.url'), '/').($path === '/' ? '/' : '/'.ltrim($path, '/'));
    }

    /** @param list<array<string, mixed>> $graph
     * @return array<string, mixed>
     */
    private function document(array $graph): array
    {
        return ['@context' => 'https://schema.org', '@graph' => $graph];
    }

    /** @param list<array{name: string, path: string}> $items
     * @return array<string, mixed>
     */
    private function breadcrumbList(array $items): array
    {
        return [
            '@type' => 'BreadcrumbList',
            'itemListElement' => collect($items)->values()->map(fn (array $item, int $index) => [
                '@type' => 'ListItem',
                'position' => $index + 1,
                'name' => $item['name'],
                'item' => $this->absolute($item['path']),
            ])->all(),
        ];
    }
}
