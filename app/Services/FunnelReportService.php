<?php

namespace App\Services;

use App\Models\CalculationEvent;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

final class FunnelReportService
{
    /** @param array{from?: string|null, to?: string|null, calculator?: string|null, category?: string|null} $filters
     * @return array{totals: array<string, int>, ratios: array<string, float|null>, rows: Collection<int, object>}
     */
    public function report(array $filters): array
    {
        $query = $this->filtered($filters);
        $totals = (clone $query)
            ->selectRaw('calculation_events.event_type, COUNT(*) as total')
            ->groupBy('calculation_events.event_type')
            ->pluck('total', 'event_type')
            ->map(fn (mixed $value): int => (int) $value)
            ->all();

        $rows = (clone $query)
            ->selectRaw('DATE(calculation_events.created_at) as event_date')
            ->selectRaw("COALESCE(calculators.key, '') as calculator_key")
            ->selectRaw("COALESCE(calculator_categories.key, '') as category_key")
            ->selectRaw('calculation_events.event_type, COUNT(*) as total')
            ->groupByRaw("DATE(calculation_events.created_at), COALESCE(calculators.key, ''), COALESCE(calculator_categories.key, ''), calculation_events.event_type")
            ->orderBy('event_date')
            ->orderBy('category_key')
            ->orderBy('calculator_key')
            ->orderBy('calculation_events.event_type')
            ->get();

        return [
            'totals' => $totals,
            'ratios' => [
                'calculation_success_rate' => $this->ratio($totals['calculation_succeeded'] ?? 0, $totals['calculation_started'] ?? 0),
                'project_add_rate' => $this->ratio($totals['project_item_added'] ?? 0, $totals['calculation_succeeded'] ?? 0),
                'shopping_view_rate' => $this->ratio($totals['shopping_list_viewed'] ?? 0, $totals['project_item_added'] ?? 0),
            ],
            'rows' => $rows,
        ];
    }

    /** @param array{from?: string|null, to?: string|null, calculator?: string|null, category?: string|null} $filters */
    private function filtered(array $filters): Builder
    {
        return CalculationEvent::query()
            ->leftJoin('calculators', 'calculation_events.calculator_id', '=', 'calculators.id')
            ->leftJoin('calculator_categories', 'calculators.calculator_category_id', '=', 'calculator_categories.id')
            ->when($filters['from'] ?? null, fn (Builder $query, string $from) => $query->whereDate('calculation_events.created_at', '>=', $from))
            ->when($filters['to'] ?? null, fn (Builder $query, string $to) => $query->whereDate('calculation_events.created_at', '<=', $to))
            ->when($filters['calculator'] ?? null, fn (Builder $query, string $calculator) => $query->where('calculators.key', $calculator))
            ->when($filters['category'] ?? null, fn (Builder $query, string $category) => $query->where('calculator_categories.key', $category));
    }

    private function ratio(int $numerator, int $denominator): ?float
    {
        return $denominator === 0 ? null : round($numerator / $denominator, 4);
    }
}
