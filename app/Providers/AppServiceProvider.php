<?php

namespace App\Providers;

use App\Models\AuditLog;
use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\CalculatorRuleSet;
use App\Models\Guide;
use App\Models\InternalLink;
use App\Models\Material;
use App\Models\MaterialPackage;
use App\Models\Redirect;
use App\Models\Source;
use App\Models\User;
use App\Policies\AuditLogPolicy;
use App\Policies\CalculatorPolicy;
use App\Services\PublicPageCache;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(Calculator::class, CalculatorPolicy::class);
        Gate::policy(AuditLog::class, AuditLogPolicy::class);
        Gate::define('access-admin', fn (User $user) => $user->can_access_admin);
        Gate::define('edit-content', fn (User $user) => $user->can_edit_content);
        Gate::define('publish-content', fn (User $user) => $user->can_publish_content);

        RateLimiter::for('admin-login', fn (Request $request) => Limit::perMinute(5)->by(
            mb_strtolower((string) $request->input('email')).'|'.$request->ip(),
        ));
        RateLimiter::for('project-mutation', fn (Request $request) => Limit::perMinute(40)->by(
            hash('sha256', (string) $request->cookie('project_owner').'|'.$request->ip()),
        ));
        RateLimiter::for('project-share', fn (Request $request) => Limit::perMinute(5)->by(
            hash('sha256', (string) $request->cookie('project_owner').'|'.$request->ip()),
        ));
        RateLimiter::for('share-exchange', fn (Request $request) => Limit::perMinute(8)->by(
            $request->ip().'|'.(string) $request->route('share'),
        ));
        RateLimiter::for('analytics-ingest', fn (Request $request) => Limit::perMinute(60)->by(
            hash('sha256', (string) $request->ip()),
        ));

        foreach ([
            Calculator::class,
            CalculatorCategory::class,
            CalculatorRuleSet::class,
            Guide::class,
            InternalLink::class,
            Material::class,
            MaterialPackage::class,
            Redirect::class,
            Source::class,
        ] as $model) {
            $model::saved(fn () => app(PublicPageCache::class)->invalidate());
            $model::deleted(fn () => app(PublicPageCache::class)->invalidate());
        }
    }
}
