@extends('layouts.app')

@section('title', 'Flooring Box Calculator | '.config('app.name'))
@section('meta_description', 'Estimate net floor area, waste allowance, whole flooring boxes, purchased coverage, surplus, and optional cost for one or more rooms.')
@section('canonical', route('calculators.flooring-box').'/')

@section('content')
    <section class="calculator-page-hero flooring-page-hero">
        <div class="shell">
            <nav class="breadcrumb" aria-label="Breadcrumb">
                <ol>
                    <li><a href="{{ route('home') }}">Home</a></li>
                    <li aria-current="page">Flooring Box Calculator</li>
                </ol>
            </nav>

            <div class="calculator-page-heading">
                <p class="eyebrow">Flooring planning</p>
                <h1>Flooring Box Calculator</h1>
                <p>Combine multiple rooms, subtract open areas, add your chosen waste allowance, and estimate the whole boxes needed.</p>
            </div>

            <div class="flooring-calculator" data-flooring-box-calculator>
                <p class="calculator-loading">Loading the calculator…</p>
                <noscript>
                    <p class="calculator-noscript">JavaScript is required for the interactive estimate. The measuring, method, assumptions, and limitations below remain available.</p>
                </noscript>
            </div>
        </div>
    </section>

    <section class="calculator-content-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">How to use it</p>
                <h2>Measure every flooring area</h2>
                <ol class="content-steps">
                    <li>Add the length and width of each rectangular room or included area.</li>
                    <li>Add rectangular openings or no-floor zones as exclusions when needed.</li>
                    <li>Enter the waste allowance you selected for the installation.</li>
                    <li>Copy the coverage per box from the exact product packaging.</li>
                    <li>Optionally enter a box price and three-letter currency code for an estimated total.</li>
                </ol>
            </article>

            <aside class="content-callout">
                <h2>Use product-specific coverage</h2>
                <p>Box coverage, waste needs, pattern repeat, matching lots, breakage, and return policies vary. Confirm the package label and installation instructions before buying.</p>
            </aside>
        </div>
    </section>

    <section class="calculator-content-section calculator-method-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">Method</p>
                <h2>From measured floor area to whole boxes</h2>
                <p>The Calculator Core totals the included rectangles, subtracts the excluded rectangles, and applies only the waste percentage you entered. It then rounds the resulting coverage up to whole boxes using your package coverage.</p>
                <p>Required coverage and purchased coverage remain separate, so you can see the effect of whole-box rounding and the expected surplus after installation.</p>
            </article>

            <article>
                <p class="eyebrow">Worked example</p>
                <h2>A room with a user-entered allowance</h2>
                <p>For a measured room, the result first reports net area and the chosen waste allowance. Package coverage then determines the whole-box purchase quantity. If you enter a price, the estimate multiplies only the whole box count using integer minor units.</p>
                <p class="formula-version">Calculation source: <code>coverage_package_v1</code> version 1.0.0.</p>
            </article>
        </div>
    </section>

    <section class="calculator-content-section">
        <div class="shell calculator-content-grid">
            <article>
                <p class="eyebrow">Assumptions</p>
                <h2>What this estimate assumes</h2>
                <ul class="content-list">
                    <li>Each included and excluded area is represented as a rectangle.</li>
                    <li>All dimensions use the selected unit system and are measured consistently.</li>
                    <li>Waste percentage, box coverage, price, and currency are your project inputs.</li>
                    <li>No exchange rate, merchant price, product coverage, or default waste recommendation is supplied.</li>
                </ul>
            </article>

            <article>
                <p class="eyebrow">Limitations</p>
                <h2>Confirm the installation plan</h2>
                <p>Irregular rooms, angled cuts, direction changes, pattern matching, stair parts, damaged material, attic-stock needs, transitions, and installation methods can change the purchase quantity. Verify measurements and product instructions before ordering.</p>
            </article>
        </div>
    </section>
@endsection
