@extends('layouts.app')

@section('title', 'Drywall Screw Calculator | '.config('app.name'))
@section('meta_description', 'Estimate drywall screws for walls, ceilings, or both using sheet layout, sourced or custom fastening rules, layers, openings, package rounding, and optional cost.')
@section('canonical', route('calculators.drywall-screw').'/')

@section('content')
    <section class="calculator-page-hero drywall-page-hero">
        <div class="shell">
            <nav class="breadcrumb" aria-label="Breadcrumb">
                <ol>
                    <li><a href="{{ route('home') }}">Home</a></li>
                    <li aria-current="page">Drywall Screw Calculator</li>
                </ol>
            </nav>

            <div class="calculator-page-heading">
                <p class="eyebrow">Drywall planning</p>
                <h1>Drywall Screw Calculator</h1>
                <p>Estimate screws for walls, ceilings, or both while keeping field fasteners, edge fasteners, shared sheet edges, layers, and rule provenance visible.</p>
            </div>

            <div class="drywall-estimate-notice" role="note">
                <strong>Estimate only.</strong>
                <span>This tool does not certify code compliance or approve a wall or ceiling assembly. Verify current manufacturer instructions, design documents, site conditions, and local requirements.</span>
            </div>

            <div class="drywall-calculator" data-drywall-screw-calculator>
                <p class="calculator-loading">Loading the calculator…</p>
                <noscript>
                    <p class="calculator-noscript">JavaScript is required for the interactive estimate. The method, source, assumptions, applicability, and safety guidance below remain available without JavaScript.</p>
                </noscript>
            </div>
        </div>
    </section>

    <section class="calculator-content-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">How to use it</p>
                <h2>Describe the actual surfaces and fastening plan</h2>
                <ol class="content-steps">
                    <li>Choose wall, ceiling, or combined; combined mode preserves separate wall and ceiling rules.</li>
                    <li>Enter rectangular surfaces and openings for layout modeling, or use total areas for a less precise isolated-sheet estimate.</li>
                    <li>Enter the actual sheet dimensions, thickness, framing type, framing spacing, and layer count.</li>
                    <li>Use the sourced single-layer preset only when its applicability matches, or enter a custom rule verified for your project.</li>
                    <li>Enter an explicit allowance and, optionally, package quantity, price, and currency.</li>
                </ol>
            </article>

            <aside class="content-callout">
                <h2>Rule-sensitive work</h2>
                <p>Fastener type, spacing, panel orientation, framing, layer sequence, adhesives, backing, floating corners, loading, and tested assemblies can change the fastening plan. Fire-rated and other special assemblies are intentionally rejected by this estimator.</p>
            </aside>
        </div>
    </section>

    <section class="calculator-content-section calculator-method-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">Grid method</p>
                <h2>Full-sheet layout with separate joint-side fastening rows</h2>
                <p>The TypeScript Calculator Core estimates whole sheets for each entered surface, lays framing lines across the sheet width, and counts unique edge and field fastening positions separately. Where long- and short-edge counting paths meet at a sheet corner, that same coordinate is counted once.</p>
                <p>Dimension mode reports row-by-row sheet-joint topology but retains the fastening row on each side of an adjacent-panel joint. USG J371 directs screws to remain at least 3/8 in from panel ends and edges, so sharing a framing member does not make the two panel-edge rows the same fasteners. Total-area mode cannot infer joint topology and conservatively retains every estimated sheet edge row.</p>
                <p class="formula-version">Calculation source: <code>fastener_grid_v1</code> version 1.0.0. Rule schema: <code>drywall fastening 1.0.0</code>.</p>
            </article>

            <article>
                <p class="eyebrow">Rule source</p>
                <h2>USG single-layer product guidance</h2>
                <p>The sourced presets use USG Sheetrock Brand Installation and Finishing Guide, J371/rev. 9-15. Its screw-attachment guidance distinguishes maximum spacing for walls and ceilings, and its framing table states single-layer applicability by location, thickness, and orientation.</p>
                <p><a href="https://www.usg.com/content/dam/USG_Marketing_Communications/united_states/product_promotional_materials/finished_assets/sheetrock-gypsum-panels-installation-guide-en-J371.pdf" rel="noopener noreferrer">Read the official USG guide</a>. Retrieved 2026-09-14.</p>
                <p>This is manufacturer guidance for the stated USG application, not a universal building code. The calculator applies the guide's single maximum spacing to both field and edge rows in its estimating model and discloses that assumption in results.</p>
            </article>
        </div>
    </section>

    <section class="calculator-content-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">Assumptions</p>
                <h2>What the estimate models</h2>
                <ul class="content-list">
                    <li>Sheets are rectangular and use one consistent orientation per entered surface.</li>
                    <li>Framing lines run along the entered sheet length and are spaced across sheet width.</li>
                    <li>Adjacent panels retain separate edge-fastener rows even where both edges bear on the same framing member.</li>
                    <li>Cut reuse, staggered joints, backing, floating intersections, and fastening sequence are not inferred.</li>
                    <li>Every layer uses the complete selected grid; multi-layer custom estimates require a project-specific verified rule.</li>
                    <li>Package size, price, currency, and allowance are user inputs; no merchant or price data is supplied.</li>
                </ul>
            </article>

            <article>
                <p class="eyebrow">Limitations and warning</p>
                <h2>Confirm the real assembly before installation</h2>
                <p>The sourced presets are limited to single-layer, mechanically screw-attached USG gypsum panels over applicable wood framing. They do not cover fire-rated, acoustically tested, shear, adhesive, resilient-channel, wet-area, multi-layer, or proprietary assemblies.</p>
                <p>Verify the current panel and fastener instructions, panel orientation and thickness, framing and backing, local code, permit documents, and any architect, engineer, or tested-assembly requirements. Results are estimates and are not guaranteed compliant or suitable for every wall or ceiling system.</p>
            </article>
        </div>
    </section>
@endsection
