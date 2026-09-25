<?php

use App\Console\Commands\CreateAdminUser;
use App\Console\Commands\PruneAnalyticsEvents;
use App\Console\Commands\ValidateAccessibility;
use App\Console\Commands\ValidateCalculators;
use App\Console\Commands\ValidateMonetization;
use App\Console\Commands\ValidateReleaseCandidate;
use App\Console\Commands\ValidateSecurity;
use App\Console\Commands\ValidateSeo;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withCommands([
        CreateAdminUser::class,
        PruneAnalyticsEvents::class,
        ValidateCalculators::class,
        ValidateAccessibility::class,
        ValidateMonetization::class,
        ValidateReleaseCandidate::class,
        ValidateSecurity::class,
        ValidateSeo::class,
    ])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->redirectGuestsTo(fn () => route('admin.login'));
        $middleware->validateCsrfTokens(except: ['analytics/events']);
        $middleware->web(append: [SecurityHeaders::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
