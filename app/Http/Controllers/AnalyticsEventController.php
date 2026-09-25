<?php

namespace App\Http\Controllers;

use App\Services\AnalyticsIngestionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

final class AnalyticsEventController extends Controller
{
    public function __invoke(Request $request, AnalyticsIngestionService $ingestion): JsonResponse
    {
        abort_if(config('monetization.kill_switch'), 404);
        abort_unless(config('monetization.analytics.mode') === 'first_party', 404);
        abort_unless(config('monetization.analytics.ingestion_enabled'), 404);
        abort_unless($request->header('X-Analytics-Consent') === 'granted', 403);

        $origin = $request->headers->get('Origin');
        $expectedOrigin = rtrim((string) config('app.url'), '/');
        abort_unless(is_string($origin) && hash_equals($expectedOrigin, rtrim($origin, '/')), 403);

        $data = $request->validate([
            'eventKey' => ['required', 'string', 'max:80', 'regex:/^[a-z][a-z0-9_]*$/'],
            'schemaVersion' => ['required', 'string', 'max:20'],
            'payload' => ['present', 'array'],
        ]);

        try {
            $ingestion->record($data['eventKey'], $data['schemaVersion'], $data['payload']);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages(['event' => $exception->getMessage()]);
        }

        return response()->json(['accepted' => true], 202)
            ->header('Cache-Control', 'no-store, private')
            ->header('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
}
