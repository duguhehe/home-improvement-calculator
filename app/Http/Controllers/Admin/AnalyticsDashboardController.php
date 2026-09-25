<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Services\FunnelReportService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class AnalyticsDashboardController extends Controller
{
    public function __construct(private readonly FunnelReportService $reports) {}

    public function index(Request $request): View
    {
        Gate::authorize('access-admin');
        $filters = $this->filters($request);

        return view('admin.analytics.index', [
            'report' => $this->reports->report($filters),
            'filters' => $filters,
            'calculators' => Calculator::query()->orderBy('key')->pluck('title', 'key'),
            'categories' => CalculatorCategory::query()->orderBy('key')->pluck('name', 'key'),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('access-admin');
        $report = $this->reports->report($this->filters($request));

        return response()->streamDownload(function () use ($report): void {
            $stream = fopen('php://output', 'wb');
            fputcsv($stream, ['date', 'category', 'calculator', 'event', 'total'], escape: '\\');
            foreach ($report['rows'] as $row) {
                fputcsv($stream, [
                    $this->csvCell((string) $row->event_date),
                    $this->csvCell((string) $row->category_key),
                    $this->csvCell((string) $row->calculator_key),
                    $this->csvCell((string) $row->event_type),
                    (int) $row->total,
                ], escape: '\\');
            }
            fclose($stream);
        }, 'aggregate-funnel.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Cache-Control' => 'no-store, private',
            'X-Robots-Tag' => 'noindex, nofollow, noarchive',
        ]);
    }

    /** @return array{from: string|null, to: string|null, calculator: string|null, category: string|null} */
    private function filters(Request $request): array
    {
        return array_merge([
            'from' => null,
            'to' => null,
            'calculator' => null,
            'category' => null,
        ], $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'calculator' => ['nullable', 'string', Rule::exists('calculators', 'key')],
            'category' => ['nullable', 'string', Rule::exists('calculator_categories', 'key')],
        ]));
    }

    private function csvCell(string $value): string
    {
        $trimmed = ltrim($value);

        return preg_match('/^[=+\-@\t\r]/', $trimmed) === 1 ? "'".$value : $value;
    }
}
