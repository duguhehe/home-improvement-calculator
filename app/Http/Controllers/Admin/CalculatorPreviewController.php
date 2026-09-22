<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Calculator;
use Illuminate\Contracts\View\View;

class CalculatorPreviewController extends Controller
{
    public function __invoke(Calculator $calculator): View
    {
        $this->authorize('view', $calculator);

        return view('calculators.show', [
            'calculator' => $calculator->load(['category', 'sources']),
            'preview' => true,
        ]);
    }
}
