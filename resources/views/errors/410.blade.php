@extends('layouts.app')

@section('title', 'Content no longer available | '.config('app.name'))
@section('meta_description', 'This content is no longer available. Browse the current home-improvement calculators and guides instead.')
@section('robots', 'noindex, nofollow, noarchive')

@section('content')
    <section class="error-section"><div class="shell error-grid"><div><p class="eyebrow">410 — Gone</p><h1>This content is no longer available.</h1><p>The retired address has no current replacement. Use the launch hubs to find published calculators and guides.</p><a class="button" href="{{ route('home') }}">Browse current tools</a></div><div class="error-measure" aria-hidden="true"><span>410</span><div></div></div></div></section>
@endsection
