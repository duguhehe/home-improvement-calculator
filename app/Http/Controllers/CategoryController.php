<?php

namespace App\Http\Controllers;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\Guide;
use App\Services\Seo\StructuredDataService;
use Illuminate\Contracts\View\View;

class CategoryController extends Controller
{
    public function __construct(private readonly StructuredDataService $structuredData) {}

    public function show(string $hubKey): View
    {
        $definition = config("seo.hubs.{$hubKey}");
        abort_unless(is_array($definition), 404);

        $hub = CalculatorCategory::query()->published()->where('key', $hubKey)->firstOrFail();
        $calculators = Calculator::query()
            ->published()
            ->where('indexing_status', 'index')
            ->whereIn('key', $definition['calculator_keys'])
            ->get()
            ->sortBy(fn (Calculator $calculator) => array_search($calculator->key, $definition['calculator_keys'], true))
            ->values();
        $guide = Guide::query()->published()->where('indexing_status', 'index')->where('key', $definition['guide_key'])->firstOrFail();
        $breadcrumbs = [['name' => 'Home', 'path' => '/'], ['name' => $hub->name, 'path' => $definition['path']]];

        return view('categories.show', [
            'hub' => $hub,
            'path' => $definition['path'],
            'calculators' => $calculators,
            'guide' => $guide,
            'breadcrumbs' => $breadcrumbs,
            'structuredData' => $this->structuredData->hub($hub, $calculators, $breadcrumbs, $definition['path']),
        ]);
    }
}
