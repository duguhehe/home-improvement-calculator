<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="robots" content="noindex, nofollow, noarchive">
        <title>@yield('title', 'Administration') | {{ config('app.name') }}</title>
        @if (file_exists(public_path('build/manifest.json')) || file_exists(public_path('hot')))
            @vite(['resources/css/app.css', 'resources/js/app.ts'])
        @endif
    </head>
    <body class="admin-body">
        <a class="skip-link" href="#admin-main">Skip to content</a>
        <header class="admin-header">
            <a class="wordmark" href="{{ route('admin.dashboard') }}">{{ config('app.name') }} admin</a>
            @auth
                <form method="POST" action="{{ route('admin.logout') }}">@csrf<button type="submit">Sign out</button></form>
            @endauth
        </header>
        @auth
            <nav class="admin-nav" aria-label="Administration">
                <a href="{{ route('admin.dashboard') }}">Dashboard</a>
                @foreach(app(App\Services\AdminResourceRegistry::class)->navigation() as $key => $label)
                    <a href="{{ route('admin.resources.index', $key) }}">{{ $label }}</a>
                @endforeach
                <a href="{{ route('admin.analytics.index') }}">Aggregate funnel</a>
                <a href="{{ route('admin.audit-logs.index') }}">Audit log</a>
            </nav>
        @endauth
        <main id="admin-main" class="admin-main" tabindex="-1">
            @if(session('status'))<div class="admin-status" role="status">{{ session('status') }}</div>@endif
            @if($errors->any())
                <div class="admin-errors" role="alert" tabindex="-1" data-error-summary>
                    <h2>Correct the following</h2>
                    <ul>@foreach($errors->all() as $error)<li>{{ $error }}</li>@endforeach</ul>
                </div>
            @endif
            @yield('content')
        </main>
    </body>
</html>
