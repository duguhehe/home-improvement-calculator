<?php

namespace App\View\Components\Monetization;

use App\Services\MonetizationPolicy;
use Closure;
use Illuminate\Contracts\View\View;
use Illuminate\View\Component;

final class AdSlot extends Component
{
    /** @var array{minimum_height: int, pages: list<string>}|null */
    public readonly ?array $placement;

    public function __construct(
        MonetizationPolicy $policy,
        public readonly string $name,
        public readonly string $pageType,
    ) {
        $this->placement = $policy->adPlacement($name, $pageType);
    }

    public function render(): View|Closure|string
    {
        return view('components.monetization.ad-slot');
    }
}
