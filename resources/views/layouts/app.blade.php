<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="description" content="@yield('meta_description', 'Plan materials, quantities and costs for your home improvement project.')">
        @hasSection('robots')
            <meta name="robots" content="@yield('robots')">
        @elseif(request()->query() !== [])
            <meta name="robots" content="noindex, follow">
        @else
            <meta name="robots" content="index, follow">
        @endif
        @hasSection('canonical')
            <link rel="canonical" href="@yield('canonical')">
        @endif

        @hasSection('canonical')
            <meta property="og:type" content="@yield('og_type', 'website')">
            <meta property="og:title" content="@yield('og_title', trim($__env->yieldContent('title')))">
            <meta property="og:description" content="@yield('og_description', trim($__env->yieldContent('meta_description')))">
            <meta property="og:url" content="@yield('canonical')">
            <meta property="og:site_name" content="{{ config('app.name') }}">
            <meta name="twitter:card" content="summary">
            <meta name="twitter:title" content="@yield('og_title', trim($__env->yieldContent('title')))">
            <meta name="twitter:description" content="@yield('og_description', trim($__env->yieldContent('meta_description')))">
        @endif

        <title>@yield('title', config('app.name'))</title>
        @stack('structured_data')

        @if (file_exists(public_path('build/manifest.json')) || file_exists(public_path('hot')))
            @vite(['resources/css/app.css', 'resources/js/app.ts'])
        @endif
        <!-- Google tag (gtag.js) -->
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-2998R8JHE0" nonce="{{ Vite::cspNonce() }}"></script>
        <script nonce="{{ Vite::cspNonce() }}">
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            gtag('config', 'G-2998R8JHE0');
        </script>
    </head>
    <body class="min-h-screen bg-canvas text-ink antialiased" data-page-category="@yield('page_category', 'public')">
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
                        <a class="nav-link" href="/fence/" @if (request()->routeIs('categories.fence')) aria-current="page" @endif>Fence</a>
                        <a class="nav-link" href="/deck/" @if (request()->routeIs('categories.deck')) aria-current="page" @endif>Deck</a>
                        <a class="nav-link" href="/drywall/" @if (request()->routeIs('categories.drywall')) aria-current="page" @endif>Drywall</a>
                        <a class="nav-link" href="/flooring-tile/" @if (request()->routeIs('categories.flooring')) aria-current="page" @endif>Flooring & tile</a>
                        <a class="nav-link" href="/outdoor-materials/" @if (request()->routeIs('categories.outdoor')) aria-current="page" @endif>Outdoor</a>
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
        <x-monetization.consent />
    </body>
</html>
