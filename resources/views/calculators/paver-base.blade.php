@extends('layouts.app')

@section('title', 'Paver Base Calculator | '.config('app.name'))
@section('meta_description', 'Estimate separate compacted, loose, and purchase volumes for aggregate base and bedding layers, with optional density, packages, and cost.')
@section('canonical', route('calculators.paver-base').'/')

@section('content')
    <section class="calculator-page-hero paver-page-hero">
        <div class="shell">
            <nav class="breadcrumb" aria-label="Breadcrumb">
                <ol>
                    <li><a href="{{ route('home') }}">Home</a></li>
                    <li aria-current="page">Paver Base Calculator</li>
                </ol>
            </nav>

            <div class="calculator-page-heading">
                <p class="eyebrow">Paver material planning</p>
                <h1>Paver Base Calculator</h1>
                <p>Estimate aggregate base and bedding as separate layers, from compacted design volume through loose and purchase quantities.</p>
            </div>

            <div class="paver-estimate-notice">
                <strong>Material estimate — not a structural design.</strong>
                <span>Final layer depth depends on soil, drainage, climate, frost, loading, the paving system, manufacturer instructions, and local requirements.</span>
            </div>

            <div class="paver-calculator" data-paver-base-calculator>
                <p class="calculator-loading">Loading the calculator…</p>
                <noscript>
                    <p class="calculator-noscript">JavaScript is required for the interactive estimate. The method, reference, assumptions, limitations, and warnings below remain available.</p>
                </noscript>
            </div>
        </div>
    </section>

    <section class="calculator-content-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">How to use it</p>
                <h2>Define area, then confirm every layer</h2>
                <ol class="content-steps">
                    <li>Add rectangular project areas and subtract any full-depth exclusions.</li>
                    <li>Choose a sourced reference or clearly marked custom inputs for each enabled layer.</li>
                    <li>Review and confirm the final compacted depth; a reference is not an automatic design.</li>
                    <li>Enter a supplier- or site-confirmed loose-volume multiplier for each material.</li>
                    <li>Optionally add matching purchase bulk density, package capacity, and price.</li>
                </ol>
            </article>

            <aside class="content-callout">
                <h2>Three volumes, three meanings</h2>
                <p>Compacted volume describes the finished layer. Loose volume applies only your explicit volume multiplier. Purchase volume adds the separate waste percentage. The calculator never converts a Proctor or relative-compaction percentage into a volume multiplier.</p>
            </aside>
        </div>
    </section>

    <section class="calculator-content-section calculator-method-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">Reference</p>
                <h2>Belgard residential installation guidance</h2>
                <p>The optional pedestrian reference records Belgard guidance for 4–6 in of compacted granular aggregate and at least 1 in of bedding sand. It is limited here to conventional residential patios and walkways, requires final-depth confirmation, and supplies no loose-volume multiplier or density.</p>
                <p><a href="https://www.belgard.com/plan-design/installation-beyond/installation/" rel="noopener noreferrer">Review the official Belgard installation page</a>.</p>
            </article>

            <article>
                <p class="eyebrow">Method</p>
                <h2>Each material remains independent</h2>
                <p>The TypeScript Calculator Core determines net rectangular area, then calculates compacted, loose, waste, and purchase volume independently for each enabled layer. Optional mass uses only a matching purchase/loose bulk density. Bulk and package purchasing retain their own units and costs.</p>
                <p class="formula-version">Calculation source: <code>layer_volume_v1</code> version 1.0.0. Reference schema: <code>paver layer rule</code> version 1.0.0.</p>
            </article>
        </div>
    </section>

    <section class="calculator-content-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">Limits</p>
                <h2>Verify the project section</h2>
                <ul class="content-list">
                    <li>This estimate does not assess bearing capacity, settlement, slope, drainage, excavation, geotextile, edge restraint, frost depth, or material gradation.</li>
                    <li>Driveways, freeze–thaw regions, weak subgrade, permeable paving, commercial use, and heavy loads require project-specific design.</li>
                    <li>Material density, moisture, gradation, handling, and achieved compaction can change actual purchase quantity.</li>
                </ul>
            </article>

            <article>
                <p class="eyebrow">Purchase check</p>
                <h2>Confirm with the supplier</h2>
                <p>Use the exact supplier basis for loose-volume conversion, density, bag or package capacity, bulk sales units, and price. Do not substitute compacted density for purchase bulk density. Results are estimates and never guaranteed quantities, code approval, or engineer approval.</p>
            </article>
        </div>
    </section>
@endsection
