<?php

namespace App\Console\Commands;

use App\Services\AnalyticsEventDictionary;
use App\Services\MonetizationPolicy;
use Illuminate\Console\Command;
use Throwable;

final class ValidateMonetization extends Command
{
    protected $signature = 'monetization:validate';

    protected $description = 'Validate analytics privacy, monetization flags, placements, and cache/performance configuration';

    public function handle(AnalyticsEventDictionary $dictionary, MonetizationPolicy $policy): int
    {
        try {
            $data = $dictionary->all();
            $analyticsMode = config('monetization.analytics.mode');
            $affiliateMode = config('monetization.affiliate.mode');
            $adMode = config('monetization.ads.mode');
            if (! in_array($analyticsMode, ['disabled', 'mock', 'first_party'], true)) {
                throw new \RuntimeException('Unknown analytics mode.');
            }
            if (! in_array($affiliateMode, ['disabled', 'mock', 'configured'], true)) {
                throw new \RuntimeException('Unknown affiliate mode.');
            }
            if (! in_array($adMode, ['disabled', 'mock'], true)) {
                throw new \RuntimeException('Only disabled or local mock advertising is permitted in Stage 10.');
            }
            if (app()->environment('production') && in_array('mock', [$analyticsMode, $affiliateMode, $adMode], true)) {
                throw new \RuntimeException('Mock monetization modes cannot run in production.');
            }
            if ($analyticsMode !== 'first_party' && config('monetization.analytics.ingestion_enabled')) {
                throw new \RuntimeException('Analytics ingestion requires first_party mode.');
            }
            foreach (config('monetization.affiliate.approved_destinations', []) as $destination) {
                if (! is_string($destination)) {
                    throw new \RuntimeException('Affiliate destinations must be strings.');
                }
                $policy->assertSafeHttpsUrl($destination);
            }
            $placements = config('monetization.ads.placements', []);
            $forbidden = config('monetization.ads.forbidden_placements', []);
            if (array_intersect(array_keys($placements), $forbidden) !== []) {
                throw new \RuntimeException('An advertising placement is explicitly forbidden.');
            }
            foreach ($placements as $key => $placement) {
                if (! is_array($placement) || ! is_int($placement['minimum_height'] ?? null) || ($placement['minimum_height'] ?? 0) < 1 || ! is_array($placement['pages'] ?? null)) {
                    throw new \RuntimeException("Advertising placement {$key} is invalid.");
                }
            }
            if ((int) config('monetization.cache.ttl_seconds') < 1) {
                throw new \RuntimeException('Public cache TTL must be positive.');
            }
        } catch (Throwable $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info(sprintf(
            'Monetization validation passed: %d events, %d ad placements, %d affiliate destinations; modes analytics=%s affiliate=%s ads=%s; kill switch=%s.',
            count($data['events']),
            count($placements),
            count(config('monetization.affiliate.approved_destinations', [])),
            $analyticsMode,
            $affiliateMode,
            $adMode,
            config('monetization.kill_switch') ? 'on' : 'off',
        ));

        return self::SUCCESS;
    }
}
