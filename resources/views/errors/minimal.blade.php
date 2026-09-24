@extends('layouts.app')

@section('title', $title.' — '.config('app.name'))
@section('robots', 'noindex, nofollow, noarchive')

@section('content')
    <section class="error-section">
        <div class="shell error-grid">
            <div>
                <p class="eyebrow">Error {{ $status }}</p>
                <h1>{{ $title }}</h1>
                <p>{{ $message }}</p>
                <a class="button" href="{{ route('home') }}">Return home</a>
            </div>

            <div class="error-measure" aria-hidden="true">
                <span>{{ $status }}</span>
                <div></div>
            </div>
        </div>
    </section>
@endsection
