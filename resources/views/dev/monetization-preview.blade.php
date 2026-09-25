@extends('layouts.app')
@section('title', 'Monetization component preview')
@section('robots', 'noindex, nofollow, noarchive')
@section('page_category', 'development')
@section('content')
    <div class="shell project-shell">
        <p class="eyebrow">Local component preview</p>
        <h1>Consent, affiliate, and advertising safeguards</h1>
        <p>This non-indexed local route uses only configured local mocks. It never loads a third-party script or contacts a commercial provider.</p>
        <section class="project-panel"><h2>Affiliate component</h2><x-monetization.affiliate-link destination-key="mock_materials" label="Open the approved mock materials resource" page-category="development" /></section>
        <section class="project-panel"><h2>Advertising component</h2><x-monetization.ad-slot name="calculator_content_end" page-type="calculator" /></section>
    </div>
@endsection
