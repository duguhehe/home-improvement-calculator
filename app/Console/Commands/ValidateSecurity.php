<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Route as RouteFacade;
use RuntimeException;
use Throwable;

final class ValidateSecurity extends Command
{
    protected $signature = 'security:validate';

    protected $description = 'Validate release security headers, routes, throttles, CSRF boundaries, safe defaults, and tracked files';

    public function handle(): int
    {
        try {
            $this->assertConfiguration();
            $routeCount = $this->assertRoutes();
            $trackedCount = $this->assertTrackedFiles();
            $this->assertSourceBoundaries();
        } catch (Throwable $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info(sprintf(
            'Security validation passed: %d routes and %d tracked files checked; CSP, CSRF, auth, throttles, sessions, private caching, and commercial fail-closed boundaries are intact.',
            $routeCount,
            $trackedCount,
        ));

        return self::SUCCESS;
    }

    private function assertConfiguration(): void
    {
        $this->assert(config('session.http_only') === true, 'Session cookies must remain HTTP-only.');
        $this->assert(in_array(config('session.same_site'), ['lax', 'strict'], true), 'Session SameSite must be lax or strict.');
        $this->assert(config('session.serialization') === 'json', 'Session serialization must remain JSON.');
        $this->assert(config('monetization.kill_switch') === true, 'The release candidate requires the global third-party kill switch.');
        foreach (['analytics', 'affiliate', 'ads'] as $mode) {
            $this->assert(config("monetization.{$mode}.mode") === 'disabled', "{$mode} must remain disabled in the release candidate.");
        }
        $this->assert(config('monetization.analytics.ingestion_enabled') === false, 'Analytics ingestion must remain disabled.');
    }

    private function assertRoutes(): int
    {
        $routes = collect(RouteFacade::getRoutes()->getRoutes());
        $named = $routes->filter(fn (Route $route): bool => $route->getName() !== null)->keyBy(fn (Route $route): string => (string) $route->getName());
        $requirements = [
            'admin.login.store' => ['POST', 'admin-login'],
            'projects.store' => ['POST', 'project-mutation'],
            'projects.update' => ['PATCH', 'project-mutation'],
            'projects.destroy' => ['DELETE', 'project-mutation'],
            'projects.shares.store' => ['POST', 'project-share'],
            'projects.shares.destroy' => ['DELETE', 'project-share'],
            'shares.exchange' => ['POST', 'share-exchange'],
            'analytics.events' => ['POST', 'analytics-ingest'],
        ];
        foreach ($requirements as $name => [$method, $throttle]) {
            $route = $named->get($name);
            $this->assert($route instanceof Route, "Required protected route {$name} is missing.");
            $this->assert(in_array($method, $route->methods(), true), "Route {$name} must use {$method}.");
            $this->assert($this->middlewareContains($route, $throttle), "Route {$name} must use {$throttle} throttling.");
        }

        foreach ($routes as $route) {
            $name = (string) $route->getName();
            if (str_starts_with($name, 'admin.') && ! in_array($name, ['admin.login', 'admin.login.store'], true)) {
                $this->assert($this->middlewareContains($route, 'auth'), "Admin route {$name} is missing authentication.");
                $this->assert($this->middlewareContains($route, 'access-admin'), "Admin route {$name} is missing authorization.");
            }
            if (preg_match('/(?:store|update|destroy|publish|unpublish|archive|transition|revoke|exchange)$/', $name) === 1) {
                $this->assert(! in_array('GET', $route->methods(), true), "State-changing route {$name} must not accept GET.");
            }
        }

        return $routes->count();
    }

    private function assertTrackedFiles(): int
    {
        $result = Process::path(base_path())->timeout(20)->run(['git', 'ls-files', '-z']);
        $this->assert($result->successful(), 'Unable to enumerate tracked files for the release security scan.');
        $files = array_values(array_filter(explode("\0", $result->output())));
        foreach ($files as $file) {
            $normalized = str_replace('\\', '/', $file);
            $isEnvironmentFile = preg_match('#(^|/)\.env(?:\..*)?$#', $normalized) === 1
                && ! str_ends_with($normalized, '/.env.example')
                && $normalized !== '.env.example';
            $this->assert(! $isEnvironmentFile, "Forbidden environment file is tracked: {$file}");
            $this->assert(! preg_match('#(^|/)(?:vendor|node_modules|public/build)(?:/|$)#', $normalized), "Forbidden generated file is tracked: {$file}");
            $this->assert(! preg_match('/\.(?:sqlite|sql|dump|pem|p12|pfx)$/i', $normalized), "Forbidden database or credential artifact is tracked: {$file}");
        }

        return count($files);
    }

    private function assertSourceBoundaries(): void
    {
        $bootstrap = $this->read('bootstrap/app.php');
        $headers = $this->read('app/Http/Middleware/SecurityHeaders.php');
        $private = $this->read('app/Http/Middleware/PrivateProjectHeaders.php');
        $access = $this->read('app/Services/AnonymousProjectAccess.php');
        $shares = $this->read('app/Http/Controllers/ProjectShareController.php');

        $this->assert(str_contains($bootstrap, "validateCsrfTokens(except: ['analytics/events'])"), 'The CSRF exception must remain limited to analytics/events.');
        $this->assert(str_contains($bootstrap, 'SecurityHeaders::class'), 'The global security-header middleware is not registered.');
        foreach (["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "script-src 'self' 'nonce-", "style-src 'self'"] as $directive) {
            $this->assert(str_contains($headers, $directive), "CSP directive is missing: {$directive}");
        }
        $this->assert(! str_contains($headers, "'unsafe-inline'"), 'CSP must not permit unsafe inline content.');
        $this->assert(str_contains($private, "'Cache-Control', 'no-store, private'"), 'Private Project responses must remain no-store.');
        $this->assert(str_contains($access, 'random_bytes(32)') && str_contains($access, "hash('sha256'"), 'Anonymous owner secrets must remain random and hashed.');
        $this->assert(str_contains($shares, 'random_bytes(32)') && str_contains($shares, "hash('sha256'"), 'Share secrets must remain random and hashed.');

        $uploadBoundaryPattern = '/(?:Uploaded'.'File|->'.'file\(|\bfile\|'.'image\b|\bmi'.'mes:)/';
        foreach ($this->phpSources() as $path => $source) {
            $this->assert(! preg_match('/(?:protected|public)\s+\$guarded\s*=\s*\[\s*\]/', $source), "Unrestricted mass assignment found in {$path}.");
            $this->assert(! preg_match($uploadBoundaryPattern, $source), "An unreviewed upload boundary was introduced in {$path}.");
            $this->assert(! preg_match('/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/', $source), "A private key marker was found in {$path}.");
            $this->assert(! preg_match('/(?:C:\\\\Users\\\\[^\\\\\s]+|\/home\/[^\/\s]+\/)/', $source), "A machine-specific absolute path was found in {$path}.");
        }
    }

    /** @return array<string, string> */
    private function phpSources(): array
    {
        $sources = [];
        foreach (['app', 'bootstrap', 'config', 'routes', 'resources/views', 'tests'] as $directory) {
            $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(base_path($directory), \FilesystemIterator::SKIP_DOTS));
            foreach ($iterator as $file) {
                if ($file->isFile() && in_array($file->getExtension(), ['php'], true)) {
                    $relative = str_replace('\\', '/', substr($file->getPathname(), strlen(base_path()) + 1));
                    $sources[$relative] = (string) file_get_contents($file->getPathname());
                }
            }
        }

        return $sources;
    }

    private function middlewareContains(Route $route, string $needle): bool
    {
        return collect($route->gatherMiddleware())->contains(fn (string $middleware): bool => str_contains($middleware, $needle));
    }

    private function read(string $path): string
    {
        $contents = file_get_contents(base_path($path));
        if (! is_string($contents)) {
            throw new RuntimeException("Unable to read {$path}.");
        }

        return $contents;
    }

    private function assert(bool $condition, string $message): void
    {
        if (! $condition) {
            throw new RuntimeException($message);
        }
    }
}
