<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="description" content="@yield('meta_description', 'Plan materials, quantities and costs for your home improvement project.')">
        @hasSection('robots')
            <meta name="robots" content="@yield('robots')">
        @endif
        @hasSection('canonical')
            <link rel="canonical" href="@yield('canonical')">
        @endif

        <title>@yield('title', config('app.name'))</title>

        @if (file_exists(public_path('build/manifest.json')) || file_exists(public_path('hot')))
            @vite(['resources/css/app.css', 'resources/js/app.ts'])
        @endif
    </head>
    <body class="min-h-screen bg-canvas text-ink antialiased">
        <a class="skip-link" href="#main-content">Skip to content</a>

        <div class="site-frame">
            <header class="site-header">
                <div class="shell header-inner">
                    <a class="wordmark" href="{{ route('home') }}" aria-label="{{ config('app.name') }} home">
                        <span class="wordmark-mark" aria-hidden="true"><span></span></span>
                        <span>{{ config('app.name') }}</span>
                    </a>

                    <nav aria-label="Primary navigation">
                        <a class="nav-link" href="{{ route('home') }}" @if (request()->routeIs('home')) aria-current="page" @endif>Home</a>
                        <a class="nav-link" href="{{ route('calculators.fence-post-spacing').'/' }}" @if (request()->routeIs('calculators.fence-post-spacing')) aria-current="page" @endif>Fence spacing</a>
                        <a class="nav-link" href="{{ route('calculators.flooring-box').'/' }}" @if (request()->routeIs('calculators.flooring-box')) aria-current="page" @endif>Flooring boxes</a>
                        <a class="nav-link" href="{{ route('calculators.drywall-screw').'/' }}" @if (request()->routeIs('calculators.drywall-screw')) aria-current="page" @endif>Drywall screws</a>
                        <a class="nav-link" href="{{ route('calculators.paver-base').'/' }}" @if (request()->routeIs('calculators.paver-base')) aria-current="page" @endif>Paver base</a>
                        <a class="nav-link" href="{{ route('projects.index') }}" @if (request()->routeIs('projects.*')) aria-current="page" @endif>My projects</a>
                    </nav>
                </div>
            </header>

            <main id="main-content" tabindex="-1">
                @yield('content')
            </main>

            <footer class="site-footer">
                <div class="shell footer-inner">
                    <div>
                        <p class="footer-title">{{ config('app.name') }}</p>
                        <p class="footer-copy">Plan materials, quantities and costs for your home improvement project.</p>
                    </div>

                    <p class="footer-meta">Built for clear estimates on any screen.</p>
                </div>
            </footer>
        </div>
    </body>
</html>
