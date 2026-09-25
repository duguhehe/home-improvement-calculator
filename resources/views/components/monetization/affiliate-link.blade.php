@if($destination)
    <aside class="commercial-card" data-affiliate-module hidden>
        <p class="eyebrow">Commercial link</p>
        <p class="commercial-disclosure">If a future approved commercial relationship is configured, this clearly labeled link may support the site. It never changes the estimate, and no live price, discount, stock, or availability is implied.</p>
        <a
            class="button"
            href="{{ $destination }}"
            rel="sponsored nofollow noopener"
            target="_blank"
            data-affiliate-link
            data-destination-key="{{ $destinationKey }}"
            data-page-category="{{ $pageCategory }}"
            @if(config('monetization.affiliate.mode') === 'mock') data-affiliate-mock @endif
        >{{ $label }} <span class="visually-hidden">(opens an external commercial resource in a new tab)</span></a>
        <p data-affiliate-status role="status" aria-live="polite"></p>
    </aside>
@endif
