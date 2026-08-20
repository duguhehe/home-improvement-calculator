@extends('layouts.app')

@section('title', 'Fence Post Spacing Calculator | '.config('app.name'))
@section('meta_description', 'Plan equal fence post spacing, post counts, shared corners, gate openings, and post positions for one or more fence runs.')
@section('canonical', route('calculators.fence-post-spacing').'/')

@section('content')
    <section class="calculator-page-hero">
        <div class="shell">
            <nav class="breadcrumb" aria-label="Breadcrumb">
                <ol>
                    <li><a href="{{ route('home') }}">Home</a></li>
                    <li aria-current="page">Fence Post Spacing Calculator</li>
                </ol>
            </nav>

            <div class="calculator-page-heading">
                <p class="eyebrow">Fence planning</p>
                <h1>Fence Post Spacing Calculator</h1>
                <p>Lay out equal post spacing across one or more fence runs without exceeding your selected maximum.</p>
            </div>

            <div class="fence-calculator" data-fence-post-spacing-calculator>
                <p class="calculator-loading">Loading the calculator…</p>
                <noscript>
                    <p class="calculator-noscript">JavaScript is required for the interactive estimate. The measuring and method guidance below remains available.</p>
                </noscript>
            </div>
        </div>
    </section>

    <section class="calculator-content-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">How to use it</p>
                <h2>Measure each straight fence run</h2>
                <ol class="content-steps">
                    <li>Measure along the fence centerline and add each straight run as a segment.</li>
                    <li>Enter the maximum spacing selected for your project.</li>
                    <li>Mark connected runs that share a physical corner post.</li>
                    <li>Use advanced options for gate openings, fixed obstacles, or known post positions.</li>
                    <li>Calculate, then transfer the ordered post positions to the site from the start of each run.</li>
                </ol>
            </article>

            <aside class="content-callout">
                <h2>Before setting posts</h2>
                <p>This tool produces a layout estimate. Verify property lines, utilities, local requirements, structural design, gate hardware, and manufacturer instructions before construction.</p>
            </aside>
        </div>
    </section>

    <section class="calculator-content-section calculator-method-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">Method</p>
                <h2>Equal spacing that stays below the maximum</h2>
                <p>For every continuous free span, the engine chooses the smallest whole number of intervals that keeps the spacing at or below your maximum. It then divides that span equally and returns every post position from the segment start.</p>
                <p>Reserved spans are removed from spacing runs, while their boundaries become fixed post locations. User-entered fixed posts split a free span into independently equalized sections.</p>
            </article>

            <article>
                <p class="eyebrow">Worked example</p>
                <h2>A 25 ft run with an 8 ft maximum</h2>
                <p>The run needs four equal intervals, so the actual spacing is 6.25 ft. With both terminal posts included, the layout uses five posts at 0, 6.25, 12.5, 18.75, and 25 ft.</p>
                <p class="formula-version">Calculation source: <code>linear_equal_spacing_v1</code> version 1.0.0.</p>
            </article>
        </div>
    </section>

    <section class="calculator-content-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">Assumptions</p>
                <h2>What this estimate assumes</h2>
                <ul class="content-list">
                    <li>Each listed segment is straight and measured along its centerline.</li>
                    <li>A shared corner joins the end of one segment to the start of the next.</li>
                    <li>Reserved-span boundaries need posts and are excluded from regular spacing.</li>
                    <li>Your maximum spacing is an input, not a universal code recommendation.</li>
                </ul>
            </article>

            <article>
                <p class="eyebrow">Limitations</p>
                <h2>Site conditions still control</h2>
                <p>Slopes, curved runs, post dimensions, soil, wind exposure, gates, bracing, utilities, easements, and local rules may change a real installation. Confirm the design with the appropriate authority or professional where required.</p>
            </article>
        </div>
    </section>
@endsection
