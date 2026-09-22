<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Calculator;
use App\Services\CalculatorPublicationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class CalculatorPublicationController extends Controller
{
    public function __construct(private readonly CalculatorPublicationService $publication) {}

    public function publish(Request $request, Calculator $calculator): RedirectResponse
    {
        $this->authorize('publish', $calculator);
        $this->publication->publish($calculator, $request->user());

        return back()->with('status', 'Calculator published.');
    }

    public function unpublish(Request $request, Calculator $calculator): RedirectResponse
    {
        $this->authorize('publish', $calculator);
        $request->validate(['confirm' => ['accepted']]);
        $this->publication->unpublish($calculator, $request->user());

        return back()->with('status', 'Calculator unpublished.');
    }

    public function archive(Request $request, Calculator $calculator): RedirectResponse
    {
        $this->authorize('publish', $calculator);
        $request->validate(['confirm' => ['accepted']]);
        $this->publication->archive($calculator, $request->user());

        return back()->with('status', 'Calculator archived.');
    }
}
