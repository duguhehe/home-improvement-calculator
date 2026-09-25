@if($placement)
    <aside
        class="ad-slot"
        data-ad-slot="{{ $name }}"
        data-page-type="{{ $pageType }}"
        style="--ad-slot-min-height: {{ $placement['minimum_height'] }}px"
        hidden
        aria-label="Advertising test placement"
    >
        <span>Local advertising mock — no provider script or network request</span>
    </aside>
@endif
