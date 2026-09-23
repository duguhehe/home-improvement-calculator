<?php

namespace App\Http\Controllers;

use App\Models\Calculator;
use Illuminate\Contracts\View\View;

class PublishedCalculatorController extends Controller
{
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

        return view('calculators.show', ['calculator' => $calculator, 'preview' => false]);
    }
}
