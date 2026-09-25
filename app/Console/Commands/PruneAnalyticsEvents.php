<?php

namespace App\Console\Commands;

use App\Models\CalculationEvent;
use Illuminate\Console\Command;

final class PruneAnalyticsEvents extends Command
{
    protected $signature = 'analytics:prune {--days= : Retention period in days}';

    protected $description = 'Delete privacy-minimized analytics events older than the configured retention period';

    public function handle(): int
    {
        $option = $this->option('days');
        $days = $option === null ? (int) config('monetization.analytics.retention_days') : (int) $option;
        if ($days < 1 || $days > 365) {
            $this->error('Retention days must be between 1 and 365.');

            return self::FAILURE;
        }
        $deleted = CalculationEvent::query()->where('created_at', '<', now()->subDays($days))->delete();
        $this->info("Pruned {$deleted} analytics event(s) older than {$days} days.");

        return self::SUCCESS;
    }
}
