<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

final class PublicPageCache
{
    private const GENERATION_KEY = 'stage10:public-page-cache:generation';

    public function generation(): string
    {
        return (string) Cache::rememberForever(self::GENERATION_KEY, fn (): string => (string) Str::uuid());
    }

    public function invalidate(): string
    {
        $generation = (string) Str::uuid();
        Cache::forever(self::GENERATION_KEY, $generation);

        return $generation;
    }

    public function key(string $path): string
    {
        $variant = json_encode([
            'path' => $path,
            'generation' => $this->generation(),
            'app' => config('app.name'),
            'url' => config('app.url'),
            'monetization' => [
                'kill' => config('monetization.kill_switch'),
                'analytics' => config('monetization.analytics.mode'),
                'affiliate' => config('monetization.affiliate.mode'),
                'ads' => config('monetization.ads.mode'),
            ],
        ], JSON_THROW_ON_ERROR);

        return 'stage10:public-page-cache:response:'.hash('sha256', $variant);
    }
}
