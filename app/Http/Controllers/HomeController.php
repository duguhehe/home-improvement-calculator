<?php

namespace App\Http\Controllers;

use App\Models\CalculatorCategory;
use App\Models\Guide;
use App\Services\Seo\StructuredDataService;
use Illuminate\Contracts\View\View;

class HomeController extends Controller
{
    public function __invoke(StructuredDataService $structuredData): View
    {
        $hubs = collect(config('seo.hubs'))->map(function (array $definition, string $key) {
            $hub = CalculatorCategory::query()->published()->where('key', $key)->firstOrFail();

            return ['model' => $hub, 'path' => $definition['path'], 'calculator_count' => count($definition['calculator_keys'])];
        })->values();
        $guides = Guide::query()->published()->where('indexing_status', 'index')->whereIn('key', array_keys(config('seo.guides')))->orderBy('id')->get();

        return view('welcome', ['hubs' => $hubs, 'guides' => $guides, 'structuredData' => $structuredData->home()]);
    }
}
