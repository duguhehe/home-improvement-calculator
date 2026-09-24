<?php

namespace App\Http\Controllers;

use App\Models\Guide;
use App\Services\Seo\SeoLaunchService;
use App\Services\Seo\StructuredDataService;
use Illuminate\Contracts\View\View;

class GuideController extends Controller
{
    public function __construct(
        private readonly SeoLaunchService $seo,
        private readonly StructuredDataService $structuredData,
    ) {}

    public function show(string $guideSlug): View
    {
        $guide = Guide::query()->with('category')->published()->where('indexing_status', 'index')->where('slug', $guideSlug)->firstOrFail();
        abort_unless(array_key_exists($guide->key, config('seo.guides')) && config("seo.guides.{$guide->key}") === $guide->path, 404);

        $hubPath = $this->seo->hubPath($guide->category->key);
        abort_unless($hubPath !== null, 404);
        $breadcrumbs = [
            ['name' => 'Home', 'path' => '/'],
            ['name' => $guide->category->name, 'path' => $hubPath],
            ['name' => $guide->title, 'path' => $guide->path],
        ];

        return view('guides.show', [
            'guide' => $guide,
            'breadcrumbs' => $breadcrumbs,
            'relatedLinks' => $this->seo->linksFor($guide, ['related_calculator']),
            'structuredData' => $this->structuredData->guide($guide, $breadcrumbs),
        ]);
    }
}
