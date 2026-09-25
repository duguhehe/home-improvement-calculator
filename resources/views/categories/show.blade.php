@extends('layouts.app')

@section('title', $hub->seo_title.' | '.config('app.name'))
@section('meta_description', $hub->meta_description)
@section('canonical', rtrim(config('app.url'), '/').$path)
@section('og_title', $hub->seo_title)
@section('og_description', $hub->meta_description)
@section('page_category', 'hub')
@push('structured_data')<x-seo.structured-data :data="$structuredData" />@endpush

@section('content')
    <section class="content-hero"><div class="shell"><x-seo.breadcrumbs :items="$breadcrumbs" /><div class="content-hero-copy"><p class="eyebrow">Project calculator hub</p><h1>{{ $hub->name }}</h1><p>{{ $hub->summary }}</p></div></div></section>

    <section class="launch-directory" aria-labelledby="calculator-list-title"><div class="shell"><div class="section-heading"><p class="eyebrow">Choose a task</p><h2 id="calculator-list-title">Calculators in this workflow</h2></div><div class="launch-card-grid">@foreach($calculators as $calculator)<article class="launch-card"><p class="eyebrow">{{ str_replace('_', ' ', $calculator->formula_key) }}</p><h3><a href="{{ $calculator->path }}">{{ $calculator->title }}</a></h3><p>{{ $calculator->short_description }}</p><a class="text-link" href="{{ $calculator->path }}">Open calculator <span aria-hidden="true">→</span></a></article>@endforeach</div></div></section>

    <x-cms.structured-content :content="$hub->content_json" />

    <section class="guide-cta"><div class="shell"><article><p class="eyebrow">Measure before estimating</p><h2>{{ $guide->title }}</h2><p>{{ $guide->excerpt }}</p><a class="button" href="{{ $guide->path }}">Read the measurement guide</a></article></div></section>
    <div class="shell"><x-monetization.ad-slot name="hub_content_end" page-type="hub" /></div>
@endsection
