<?php

namespace App\Http\Controllers;

use App\Models\Calculator;
use App\Services\Seo\SeoLaunchService;
use App\Services\Seo\StructuredDataService;
use Illuminate\Contracts\View\View;

class PublishedCalculatorController extends Controller
{
    public function __construct(
        private readonly SeoLaunchService $seo,
        private readonly StructuredDataService $structuredData,
    ) {}

    public function show(string $calculatorKey): View
    {
        $calculator = Calculator::query()
            ->with([
                'category',
                'sources' => fn ($query) => $query->wherePivot('is_required', true)->orderByPivot('sort_order'),
                'internalLinks' => fn ($query) => $query->where('is_active', true)->orderBy('sort_order'),
                'internalLinks.target',
            ])
            ->published()
            ->where('key', $calculatorKey)
            ->firstOrFail();

        $hub = $this->seo->hubDefinitionForCalculator($calculator->key);
        abort_unless($hub !== null, 404);
        $breadcrumbs = [
            ['name' => 'Home', 'path' => '/'],
            ['name' => $calculator->category->name, 'path' => $hub['path']],
            ['name' => $calculator->title, 'path' => $calculator->path],
        ];

        return view('calculators.show', [
            'calculator' => $calculator,
            'preview' => false,
            'breadcrumbs' => $breadcrumbs,
            'seoLinks' => $this->seo->linksFor($calculator, ['related_calculator', 'related_guide', 'next_step']),
            'structuredData' => $this->structuredData->calculator($calculator, $breadcrumbs),
        ]);
    }
}
