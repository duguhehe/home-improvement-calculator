@if($placement)
    <aside
        class="ad-slot ad-slot--{{ $placement['minimum_height'] }}"
        data-ad-slot="{{ $name }}"
        data-page-type="{{ $pageType }}"
        hidden
        aria-label="Advertising test placement"
    >
        <span>Local advertising mock — no provider script or network request</span>
    </aside>
@endif
