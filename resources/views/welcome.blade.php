@extends('layouts.app')

@section('title', config('seo.home.title').' | '.config('app.name'))
@section('meta_description', config('seo.home.description'))
@section('canonical', rtrim(config('app.url'), '/').'/')
@section('og_title', config('seo.home.title'))
@section('og_description', config('seo.home.description'))
@section('page_category', 'home')
@push('structured_data')<x-seo.structured-data :data="$structuredData" />@endpush

@section('content')
    <section class="hero">
        <div class="shell hero-grid">
            <div class="hero-copy">
                <p class="eyebrow">Home improvement, measured clearly</p>
                <h1>Turn project measurements into a practical materials plan.</h1>
                <p class="hero-lede">Plan materials, quantities and costs for your home improvement project.</p>

                <div class="foundation-note" role="note">
                    <span class="foundation-note-mark" aria-hidden="true"></span>
                    <p>Choose from 20 tested calculators, then keep compatible material results together in a private Project.</p>
                </div>
                <a class="text-link" href="{{ route('calculators.fence-post-spacing').'/' }}">Try the Fence Post Spacing Calculator <span aria-hidden="true">→</span></a>
            </div>

            <div class="measure-card" aria-label="Planning workflow">
                <div class="measure-card-topline">
                    <span>Project plan</span>
                    <span aria-hidden="true">01 / 04</span>
                </div>

                <ol class="workflow-list">
                    <li>
                        <span class="workflow-number">01</span>
                        <div><strong>Measure</strong><span>Capture the dimensions that define the job.</span></div>
                    </li>
                    <li>
                        <span class="workflow-number">02</span>
                        <div><strong>Calculate</strong><span>Apply a clear, tested estimation method.</span></div>
                    </li>
                    <li>
                        <span class="workflow-number">03</span>
                        <div><strong>Plan materials</strong><span>Separate what the project needs from what to buy.</span></div>
                    </li>
                    <li>
                        <span class="workflow-number">04</span>
                        <div><strong>Estimate cost</strong><span>Build a practical shopping and budget view.</span></div>
                    </li>
                </ol>

                <div class="measure-rule" aria-hidden="true">
                    @foreach (range(0, 12) as $tick)
                        <span class="{{ $tick % 4 === 0 ? 'is-major' : '' }}"></span>
                    @endforeach
                </div>
            </div>
        </div>
    </section>

    <section class="launch-directory" aria-labelledby="hub-directory-title">
        <div class="shell">
            <div class="section-heading"><p class="eyebrow">Calculator hubs</p><h2 id="hub-directory-title">Start with the part of the project you can measure.</h2></div>
            <div class="launch-card-grid">
                @foreach($hubs as $hub)
                    <article class="launch-card"><p class="eyebrow">{{ $hub['calculator_count'] }} calculators</p><h3><a href="{{ $hub['path'] }}">{{ $hub['model']->name }}</a></h3><p>{{ $hub['model']->summary }}</p><a class="text-link" href="{{ $hub['path'] }}">Open {{ $hub['model']->name }} <span aria-hidden="true">→</span></a></article>
                @endforeach
            </div>
        </div>
    </section>

    <section class="launch-directory launch-directory--muted" aria-labelledby="guide-directory-title">
        <div class="shell">
            <div class="section-heading"><p class="eyebrow">Measurement guides</p><h2 id="guide-directory-title">Build a better input plan before calculating.</h2></div>
            <div class="guide-link-grid">
                @foreach($guides as $guide)
                    <article><h3><a href="{{ $guide->path }}">{{ $guide->title }}</a></h3><p>{{ $guide->excerpt }}</p></article>
                @endforeach
            </div>
        </div>
    </section>

    <section class="principles-section" aria-labelledby="principles-title">
        <div class="shell">
            <div class="section-heading">
                <p class="eyebrow">A dependable foundation</p>
                <h2 id="principles-title">Designed around the way projects actually move.</h2>
            </div>

            <div class="principles-grid">
                <article>
                    <span>01</span>
                    <h3>Clear assumptions</h3>
                    <p>Every estimate will show the method, inputs, and practical limits behind the result.</p>
                </article>
                <article>
                    <span>02</span>
                    <h3>Real purchase quantities</h3>
                    <p>Required material and whole-package purchase amounts will stay visibly distinct.</p>
                </article>
                <article>
                    <span>03</span>
                    <h3>Built for the jobsite</h3>
                    <p>The interface begins at a 360-pixel mobile viewport and remains useful on larger screens.</p>
                </article>
            </div>
        </div>
    </section>
@endsection
