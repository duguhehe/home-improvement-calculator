<?php

namespace App\View\Components\Monetization;

use App\Services\MonetizationPolicy;
use Closure;
use Illuminate\Contracts\View\View;
use Illuminate\View\Component;

final class AffiliateLink extends Component
{
    public readonly ?string $destination;

    public function __construct(
        MonetizationPolicy $policy,
        public readonly string $destinationKey,
        public readonly string $label,
        public readonly string $pageCategory,
    ) {
        $this->destination = $policy->affiliateDestination($destinationKey);
    }

    public function render(): View|Closure|string
    {
        return view('components.monetization.affiliate-link');
    }
}
