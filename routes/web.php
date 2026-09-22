<?php

use App\Http\Controllers\Admin\AuditLogController;
use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\CalculatorPreviewController;
use App\Http\Controllers\Admin\CalculatorPublicationController;
use App\Http\Controllers\Admin\CmsResourceController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\PublishedCalculatorController;
use App\Http\Controllers\RedirectController;
use App\Http\Controllers\SitemapController;
use App\Http\Middleware\AdminSecurityHeaders;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
})->name('home');

Route::get('/health', HealthController::class)->name('health');

Route::get('/fence/fence-post-spacing-calculator/', fn (PublishedCalculatorController $controller) => $controller->show('fence_post_spacing'))
    ->name('calculators.fence-post-spacing');

Route::get('/flooring/flooring-box-calculator/', fn (PublishedCalculatorController $controller) => $controller->show('flooring_box'))
    ->name('calculators.flooring-box');

Route::get('/drywall/drywall-screw-calculator/', fn (PublishedCalculatorController $controller) => $controller->show('drywall_screw'))
    ->name('calculators.drywall-screw');

Route::get('/pavers/paver-base-calculator/', fn (PublishedCalculatorController $controller) => $controller->show('paver_base'))
    ->name('calculators.paver-base');

Route::middleware(AdminSecurityHeaders::class)->group(function () {
    Route::get('/admin/login', [AuthController::class, 'create'])->name('admin.login');
    Route::post('/admin/login', [AuthController::class, 'store'])->middleware('throttle:admin-login')->name('admin.login.store');

    Route::prefix('admin')->middleware(['auth', 'can:access-admin'])->name('admin.')->group(function () {
        Route::get('/', DashboardController::class)->name('dashboard');
        Route::post('/logout', [AuthController::class, 'destroy'])->name('logout');
        Route::get('/audit-logs', [AuditLogController::class, 'index'])->name('audit-logs.index');
        Route::get('/audit-logs/{auditLog}', [AuditLogController::class, 'show'])->name('audit-logs.show');
        Route::get('/calculators/{calculator}/preview', CalculatorPreviewController::class)->name('calculators.preview');
        Route::post('/calculators/{calculator}/publish', [CalculatorPublicationController::class, 'publish'])->name('calculators.publish');
        Route::post('/calculators/{calculator}/unpublish', [CalculatorPublicationController::class, 'unpublish'])->name('calculators.unpublish');
        Route::post('/calculators/{calculator}/archive', [CalculatorPublicationController::class, 'archive'])->name('calculators.archive');
        Route::post('/{resource}/{record}/{transition}', [CmsResourceController::class, 'transition'])
            ->where('resource', 'categories|guides|materials|packages|sources|rule-sets')
            ->where('transition', 'publish|unpublish|archive')
            ->name('resources.transition');
        Route::get('/{resource}', [CmsResourceController::class, 'index'])->where('resource', 'categories|calculators|guides|internal-links|redirects|materials|packages|sources|rule-sets')->name('resources.index');
        Route::get('/{resource}/create', [CmsResourceController::class, 'create'])->where('resource', 'categories|calculators|guides|internal-links|redirects|materials|packages|sources|rule-sets')->name('resources.create');
        Route::post('/{resource}', [CmsResourceController::class, 'store'])->where('resource', 'categories|calculators|guides|internal-links|redirects|materials|packages|sources|rule-sets')->name('resources.store');
        Route::get('/{resource}/{record}/edit', [CmsResourceController::class, 'edit'])->where('resource', 'categories|calculators|guides|internal-links|redirects|materials|packages|sources|rule-sets')->name('resources.edit');
        Route::get('/{resource}/{record}/preview', [CmsResourceController::class, 'preview'])->where('resource', 'categories|guides')->name('resources.preview');
        Route::put('/{resource}/{record}', [CmsResourceController::class, 'update'])->where('resource', 'categories|calculators|guides|internal-links|redirects|materials|packages|sources|rule-sets')->name('resources.update');
        Route::delete('/{resource}/{record}', [CmsResourceController::class, 'destroy'])->where('resource', 'categories|calculators|guides|internal-links|redirects|materials|packages|sources|rule-sets')->name('resources.destroy');
    });
});

Route::get('/sitemap.xml', SitemapController::class)->name('sitemap');

if (app()->environment(['local', 'testing'])) {
    Route::get('/__dev/calculator-preview', function () {
        return response()
            ->view('dev.calculator-preview')
            ->header('X-Robots-Tag', 'noindex, nofollow, noarchive');
    })->name('dev.calculator-preview');
}

Route::fallback(RedirectController::class);
