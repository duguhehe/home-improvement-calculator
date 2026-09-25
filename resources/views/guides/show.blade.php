@extends('layouts.app')

@section('title', $guide->seo_title.' | '.config('app.name'))
@section('meta_description', $guide->meta_description)
@section('canonical', rtrim(config('app.url'), '/').$guide->path)
@section('og_type', 'article')
@section('og_title', $guide->seo_title)
@section('og_description', $guide->meta_description)
@section('page_category', 'guide')
@push('structured_data')<x-seo.structured-data :data="$structuredData" />@endpush

@section('content')
    <article>
        <header class="content-hero"><div class="shell"><x-seo.breadcrumbs :items="$breadcrumbs" /><div class="content-hero-copy"><p class="eyebrow">Measurement guide</p><h1>{{ $guide->title }}</h1><p>{{ $guide->excerpt }}</p></div></div></header>
        <x-cms.structured-content :content="$guide->content_json" />
    </article>

    <section class="launch-directory launch-directory--muted" aria-labelledby="guide-calculators-title"><div class="shell"><div class="section-heading"><p class="eyebrow">Put the measurements to work</p><h2 id="guide-calculators-title">Related calculators</h2></div><div class="guide-link-grid">@foreach($relatedLinks as $link)<article><h3><a href="{{ $link['path'] }}" data-product-event="related_calculator_clicked" data-product-target-key="{{ $link['target_key'] }}">{{ $link['anchor'] }}</a></h3><p>Use the measurements and assumptions from this guide in the calculator, then review its method and limitations.</p></article>@endforeach</div></div></section>
    <div class="shell"><x-monetization.ad-slot name="guide_content_end" page-type="guide" /></div>
@endsection
