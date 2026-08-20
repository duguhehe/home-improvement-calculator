@extends('layouts.app')

@section('title', 'Calculator Core Preview — ' . config('app.name'))
@section('meta_description', 'Development-only preview of the universal calculator engine core.')
@section('robots', 'noindex, nofollow, noarchive')

@section('content')
    <section class="calculator-preview-section">
        <div class="shell calculator-preview-grid">
            <header class="calculator-preview-intro">
                <p class="eyebrow">Stage 1 development fixture</p>
                <h1>Universal calculator shell</h1>
                <p>This non-public fixture verifies schema-driven fields, SI normalization, a versioned formula plugin, and the result view-model boundary.</p>
                <p class="calculator-preview-note">Infrastructure preview only. It is not a home-improvement estimate.</p>
            </header>

            <div class="calculator-preview-card" data-calculator-preview>
                <noscript>This development preview requires JavaScript to exercise the Calculator Core.</noscript>
            </div>
        </div>
    </section>
@endsection
