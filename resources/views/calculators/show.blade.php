@extends('layouts.app')

@section('title', $calculator->seo_title.' | '.config('app.name'))
@section('meta_description', $calculator->meta_description)
@section('canonical', rtrim(config('app.url'), '/').$calculator->path)
@section('og_title', $calculator->seo_title)
@section('og_description', $calculator->meta_description)
@section('page_category', 'calculator')
@if($preview || isset($projectEdit)) @section('robots', 'noindex, nofollow, noarchive') @endif
@isset($structuredData) @push('structured_data')<x-seo.structured-data :data="$structuredData" />@endpush @endisset

@section('content')
    @if($preview)
        <div class="preview-banner" role="status"><strong>Editorial preview</strong> — this content is not public and is not indexable. Status: {{ $calculator->status }}.</div>
    @endif
    <section class="calculator-page-hero {{ str_replace('_', '-', $calculator->key) }}-page-hero">
        <div class="shell">
            @isset($breadcrumbs)<x-seo.breadcrumbs :items="$breadcrumbs" />@else<nav class="breadcrumb" aria-label="Breadcrumb"><ol><li><a href="{{ route('home') }}">Home</a></li><li aria-current="page">{{ $calculator->title }}</li></ol></nav>@endisset
            <div class="calculator-page-heading"><p class="eyebrow">{{ $calculator->category->name }}</p><h1>{{ $calculator->h1 }}</h1><p>{{ $calculator->short_description }}</p></div>
            <div
                data-calculator-key="{{ $calculator->key }}"
                data-manifest-schema="{{ config('calculators.manifest_schema_version') }}"
                data-manifest-digest="{{ app(\App\Services\CalculatorManifestService::class)->load()['digest'] }}"
                data-project-choices-url="{{ route('projects.choices') }}"
                data-project-create-url="{{ route('projects.store') }}"
                data-definition-version="{{ $calculator->definition_version }}"
                data-formula-version="{{ $calculator->formula_version }}"
                @isset($projectEdit)
                    data-project-edit-snapshot-url="{{ $projectEdit['snapshotUrl'] }}"
                    data-project-edit-confirm-url="{{ route('projects.items.confirm', [$projectEdit['projectId'], $projectEdit['itemId']]) }}"
                @endisset
                @if($calculator->key === 'fence_post_spacing') data-fence-post-spacing-calculator @endif
                @if($calculator->key === 'flooring_box') data-flooring-box-calculator @endif
                @if($calculator->key === 'drywall_screw') data-drywall-screw-calculator @endif
                @if($calculator->key === 'paver_base') data-paver-base-calculator @endif
            >
                <p class="calculator-loading">Loading the calculator…</p>
                <noscript><p class="calculator-noscript">JavaScript is required for the interactive estimate. The method, assumptions, limitations, and source information below remain available.</p></noscript>
            </div>
            <form hidden>@csrf</form>
        </div>
    </section>
    <x-cms.structured-content :content="$calculator->content_json" />
    <section class="calculator-content-section"><div class="shell"><article><p class="eyebrow">Calculation provenance</p><h2>Code-owned calculation engine</h2><p>Definition <code>{{ $calculator->definition_key }}</code> {{ $calculator->definition_version }} uses formula <code>{{ $calculator->formula_key }}</code> {{ $calculator->formula_version }}. Editorial content and database records cannot execute or replace the formula.</p>@if($calculator->sources->isNotEmpty())<h3>Required sources</h3><ul class="content-list">@foreach($calculator->sources as $source)<li>{{ $source->publisher }} — {{ $source->citation }} (version {{ $source->version }})</li>@endforeach</ul>@endif</article></div></section>
    @isset($seoLinks)
        <section class="calculator-content-section" aria-labelledby="related-calculators-heading"><div class="shell"><article><p class="eyebrow">Keep planning</p><h2 id="related-calculators-heading">Related calculators and guidance</h2><ul class="content-list">@foreach($seoLinks as $link)<li><a href="{{ $link['path'] }}" data-product-event="{{ $link['relationship'] === 'related_guide' ? 'guide_clicked' : 'related_calculator_clicked' }}" data-product-target-key="{{ $link['target_key'] }}">{{ $link['anchor'] }}</a> <span class="link-relationship">{{ str_replace('_', ' ', $link['relationship']) }}</span></li>@endforeach</ul></article></div></section>
    @elseif($calculator->internalLinks->isNotEmpty())
        <section class="calculator-content-section" aria-labelledby="related-calculators-heading"><div class="shell"><article><p class="eyebrow">Keep planning</p><h2 id="related-calculators-heading">Related calculators</h2><ul class="content-list">@foreach($calculator->internalLinks as $link)@if($link->target instanceof \App\Models\Calculator && $link->target->status === 'published')<li><a href="{{ $link->target->path }}">{{ $link->anchor_text }}</a></li>@endif @endforeach</ul></article></div></section>
    @endif
    <div class="shell commercial-zone">
        <x-monetization.affiliate-link destination-key="calculator_materials" label="Open an approved materials resource" page-category="calculator" />
        <x-monetization.ad-slot name="calculator_content_end" page-type="calculator" />
    </div>
@endsection
