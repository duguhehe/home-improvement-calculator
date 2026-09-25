<?php

namespace App\Http\Middleware;

use App\Services\PublicPageCache;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

final class CachePublicPage
{
    public function __construct(private readonly PublicPageCache $pages) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (! config('monetization.cache.enabled') || ! $request->isMethod('GET')) {
            return $this->privateWhenVariant($request, $next($request), 'BYPASS');
        }
        if ($request->query() !== []) {
            return $this->privateWhenVariant($request, $next($request), 'BYPASS');
        }

        try {
            $key = $this->pages->key('/'.ltrim($request->path(), '/'));
            $cached = Cache::get($key);
        } catch (Throwable) {
            /** @var Response $response */
            $response = $next($request);
            $response->headers->set('Cache-Control', 'public, max-age=0, must-revalidate');
            $response->headers->set('X-Application-Cache', 'ERROR-BYPASS');

            return $response;
        }

        if (is_array($cached) && isset($cached['content'], $cached['content_type'], $cached['etag'])) {
            return response($cached['content'], 200, [
                'Content-Type' => $cached['content_type'],
                'Cache-Control' => $this->cacheControl(),
                'ETag' => $cached['etag'],
                'X-Application-Cache' => 'HIT',
            ]);
        }

        /** @var Response $response */
        $response = $next($request);
        if ($response->getStatusCode() !== 200 || $response->headers->has('Set-Cookie')) {
            return $this->privateWhenVariant($request, $response, 'BYPASS');
        }
        $content = (string) $response->getContent();
        $contentType = (string) ($response->headers->get('Content-Type') ?: 'text/html; charset=UTF-8');
        $etag = '"'.hash('sha256', $content).'"';

        try {
            Cache::put($key, ['content' => $content, 'content_type' => $contentType, 'etag' => $etag], (int) config('monetization.cache.ttl_seconds'));
        } catch (Throwable) {
            $response->headers->set('Cache-Control', 'public, max-age=0, must-revalidate');
            $response->headers->set('X-Application-Cache', 'ERROR-BYPASS');

            return $response;
        }

        $response->headers->set('Cache-Control', $this->cacheControl());
        $response->headers->set('ETag', $etag);
        $response->headers->set('X-Application-Cache', 'MISS');

        return $response;
    }

    private function privateWhenVariant(Request $request, Response $response, string $state): Response
    {
        if ($request->query() !== []) {
            $response->headers->set('Cache-Control', 'no-store, private');
        }
        $response->headers->set('X-Application-Cache', $state);

        return $response;
    }

    private function cacheControl(): string
    {
        $ttl = (int) config('monetization.cache.ttl_seconds');
        $stale = (int) config('monetization.cache.stale_while_revalidate_seconds');

        return "public, max-age=0, s-maxage={$ttl}, stale-while-revalidate={$stale}";
    }
}
