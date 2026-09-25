<?php

namespace App\Services;

use InvalidArgumentException;

final class MonetizationPolicy
{
    public function killed(): bool
    {
        return (bool) config('monetization.kill_switch');
    }

    public function affiliateDestination(string $key): ?string
    {
        $mode = config('monetization.affiliate.mode');
        if ($this->killed() || $mode === 'disabled' || ($mode === 'mock' && ! app()->environment(['local', 'testing']))) {
            return null;
        }
        $destination = config("monetization.affiliate.approved_destinations.{$key}");
        if (! is_string($destination) || $destination === '') {
            return null;
        }
        $this->assertSafeHttpsUrl($destination);

        return $destination;
    }

    /** @return array{minimum_height: int, pages: list<string>}|null */
    public function adPlacement(string $key, string $pageType): ?array
    {
        if ($this->killed() || config('monetization.ads.mode') !== 'mock' || ! app()->environment(['local', 'testing'])) {
            return null;
        }
        if (in_array($key, config('monetization.ads.forbidden_placements', []), true)) {
            throw new InvalidArgumentException('The requested advertising placement is forbidden.');
        }
        $placement = config("monetization.ads.placements.{$key}");
        if (! is_array($placement) || ! in_array($pageType, $placement['pages'] ?? [], true)) {
            return null;
        }
        if (! is_int($placement['minimum_height'] ?? null) || $placement['minimum_height'] < 1) {
            throw new InvalidArgumentException('The advertising placement dimensions are invalid.');
        }

        return $placement;
    }

    public function assertSafeHttpsUrl(string $destination): void
    {
        $parts = parse_url($destination);
        if (! is_array($parts) || ($parts['scheme'] ?? null) !== 'https' || ! isset($parts['host'])) {
            throw new InvalidArgumentException('Affiliate destinations must be absolute HTTPS URLs.');
        }
        $query = [];
        parse_str((string) ($parts['query'] ?? ''), $query);
        $forbidden = ['measurement', 'input', 'project', 'token', 'owner', 'share', 'email', 'address'];
        foreach (array_keys($query) as $key) {
            if (in_array(mb_strtolower((string) $key), $forbidden, true)) {
                throw new InvalidArgumentException('Affiliate destinations cannot contain sensitive query parameters.');
            }
        }
    }
}
