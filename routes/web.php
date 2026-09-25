<?php

use App\Http\Controllers\Admin\AnalyticsDashboardController;
use App\Http\Controllers\Admin\AuditLogController;
use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\CalculatorPreviewController;
use App\Http\Controllers\Admin\CalculatorPublicationController;
use App\Http\Controllers\Admin\CmsResourceController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\AnalyticsEventController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\GuideController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ProjectShareController;
use App\Http\Controllers\PublishedCalculatorController;
use App\Http\Controllers\RedirectController;
use App\Http\Controllers\RobotsController;
use App\Http\Controllers\SitemapController;
use App\Http\Middleware\AdminSecurityHeaders;
use App\Http\Middleware\CachePublicPage;
use App\Http\Middleware\PrivateProjectHeaders;
use Illuminate\Support\Facades\Route;

Route::get('/', HomeController::class)->middleware(CachePublicPage::class)->name('home');

Route::get('/health', HealthController::class)->name('health');

foreach (config('seo.hubs') as $key => $definition) {
    Route::get($definition['path'], fn (CategoryController $controller) => $controller->show($key))->middleware(CachePublicPage::class)->name("categories.{$key}");
}
Route::get('/guides/{guideSlug}/', [GuideController::class, 'show'])
    ->where('guideSlug', '[a-z0-9-]+')
    ->middleware(CachePublicPage::class)
    ->name('guides.show');

Route::get('/fence/fence-post-spacing-calculator/', fn (PublishedCalculatorController $controller) => $controller->show('fence_post_spacing'))
    ->name('calculators.fence-post-spacing');

Route::get('/flooring/flooring-box-calculator/', fn (PublishedCalculatorController $controller) => $controller->show('flooring_box'))
    ->name('calculators.flooring-box');

Route::get('/drywall/drywall-screw-calculator/', fn (PublishedCalculatorController $controller) => $controller->show('drywall_screw'))
    ->name('calculators.drywall-screw');

Route::get('/pavers/paver-base-calculator/', fn (PublishedCalculatorController $controller) => $controller->show('paver_base'))
    ->name('calculators.paver-base');

$stageEightCalculatorRoutes = [
    ['fence_post_concrete', '/fence/fence-post-concrete-calculator/', 'fence-post-concrete'],
    ['fence_picket_spacing', '/fence/fence-picket-spacing-calculator/', 'fence-picket-spacing'],
    ['privacy_fence', '/fence/privacy-fence-calculator/', 'privacy-fence'],
    ['deck_screw', '/deck/deck-screw-calculator/', 'deck-screw'],
    ['deck_joist', '/deck/deck-joist-calculator/', 'deck-joist'],
    ['deck_footing', '/deck/deck-footing-calculator/', 'deck-footing'],
    ['drywall_mud', '/drywall/drywall-mud-calculator/', 'drywall-mud'],
    ['drywall_tape', '/drywall/drywall-tape-calculator/', 'drywall-tape'],
    ['ceiling_drywall', '/drywall/ceiling-drywall-calculator/', 'ceiling-drywall'],
    ['flooring_waste', '/flooring/flooring-waste-calculator/', 'flooring-waste'],
    ['underlayment', '/flooring/underlayment-calculator/', 'underlayment'],
    ['tile_grout', '/tile/tile-grout-calculator/', 'tile-grout'],
    ['tile_box', '/tile/tile-box-calculator/', 'tile-box'],
    ['paver_sand', '/pavers/paver-sand-calculator/', 'paver-sand'],
    ['insulation_bags', '/insulation/insulation-bags-calculator/', 'insulation-bags'],
    ['gravel_driveway', '/driveway/gravel-driveway-calculator/', 'gravel-driveway'],
];

foreach ($stageEightCalculatorRoutes as [$key, $path, $name]) {
    Route::get($path, fn (PublishedCalculatorController $controller) => $controller->show($key))
        ->name("calculators.{$name}");
}

Route::middleware(PrivateProjectHeaders::class)->group(function () {
    Route::get('/projects/', [ProjectController::class, 'index'])->name('projects.index');
    Route::get('/projects/choices', [ProjectController::class, 'choices'])->name('projects.choices');
    Route::post('/projects/', [ProjectController::class, 'store'])->middleware('throttle:project-mutation')->name('projects.store');
    Route::get('/projects/{project}/', [ProjectController::class, 'show'])->name('projects.show');
    Route::patch('/projects/{project}/', [ProjectController::class, 'update'])->middleware('throttle:project-mutation')->name('projects.update');
    Route::delete('/projects/{project}/', [ProjectController::class, 'destroy'])->middleware('throttle:project-mutation')->name('projects.destroy');
    Route::post('/projects/{project}/items', [ProjectController::class, 'addItem'])->middleware('throttle:project-mutation')->name('projects.items.store');
    Route::post('/projects/{project}/items/reorder', [ProjectController::class, 'reorder'])->middleware('throttle:project-mutation')->name('projects.items.reorder');
    Route::patch('/projects/{project}/items/{item}', [ProjectController::class, 'renameItem'])->middleware('throttle:project-mutation')->name('projects.items.update');
    Route::delete('/projects/{project}/items/{item}', [ProjectController::class, 'removeItem'])->middleware('throttle:project-mutation')->name('projects.items.destroy');
    Route::get('/projects/{project}/items/{item}/edit', [ProjectController::class, 'edit'])->name('projects.items.edit');
    Route::get('/projects/{project}/items/{item}/snapshot', [ProjectController::class, 'snapshot'])->name('projects.items.snapshot');
    Route::post('/projects/{project}/items/{item}/confirm', [ProjectController::class, 'confirm'])->middleware('throttle:project-mutation')->name('projects.items.confirm');
    Route::post('/projects/{project}/shopping', [ProjectController::class, 'saveShopping'])->middleware('throttle:project-mutation')->name('projects.shopping.store');
    Route::get('/projects/{project}/print', [ProjectController::class, 'print'])->name('projects.print');
    Route::post('/projects/{project}/shares', [ProjectShareController::class, 'create'])->middleware('throttle:project-share')->name('projects.shares.store');
    Route::delete('/projects/{project}/shares/{share}', [ProjectShareController::class, 'revoke'])->middleware('throttle:project-share')->name('projects.shares.destroy');
    Route::get('/shares/{share}/', [ProjectShareController::class, 'bootstrap'])->name('shares.bootstrap');
    Route::post('/shares/{share}/exchange', [ProjectShareController::class, 'exchange'])->middleware('throttle:share-exchange')->name('shares.exchange');
    Route::get('/shares/{share}/view/', [ProjectShareController::class, 'view'])->name('shares.view');
});

Route::middleware(AdminSecurityHeaders::class)->group(function () {
    Route::get('/admin/login', [AuthController::class, 'create'])->name('admin.login');
    Route::post('/admin/login', [AuthController::class, 'store'])->middleware('throttle:admin-login')->name('admin.login.store');

    Route::prefix('admin')->middleware(['auth', 'can:access-admin'])->name('admin.')->group(function () {
        Route::get('/', DashboardController::class)->name('dashboard');
        Route::post('/logout', [AuthController::class, 'destroy'])->name('logout');
        Route::get('/audit-logs', [AuditLogController::class, 'index'])->name('audit-logs.index');
        Route::get('/audit-logs/{auditLog}', [AuditLogController::class, 'show'])->name('audit-logs.show');
        Route::get('/analytics', [AnalyticsDashboardController::class, 'index'])->name('analytics.index');
        Route::get('/analytics/export', [AnalyticsDashboardController::class, 'export'])->name('analytics.export');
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

Route::post('/analytics/events', AnalyticsEventController::class)->middleware('throttle:analytics-ingest')->name('analytics.events');
Route::get('/sitemap.xml', SitemapController::class)->middleware(CachePublicPage::class)->name('sitemap');
Route::get('/robots.txt', RobotsController::class)->middleware(CachePublicPage::class)->name('robots');

if (app()->environment(['local', 'testing'])) {
    Route::get('/__dev/calculator-preview', function () {
        return response()
            ->view('dev.calculator-preview')
            ->header('X-Robots-Tag', 'noindex, nofollow, noarchive');
    })->name('dev.calculator-preview');
    Route::get('/__dev/monetization-preview', function () {
        return response()
            ->view('dev.monetization-preview')
            ->header('X-Robots-Tag', 'noindex, nofollow, noarchive')
            ->header('Cache-Control', 'no-store, private');
    })->name('dev.monetization-preview');
}

Route::fallback(RedirectController::class);
