<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use RuntimeException;
use Tests\TestCase;

class HealthEndpointTest extends TestCase
{
    public function test_liveness_endpoint_is_available(): void
    {
        $this->get('/up')->assertOk();
    }

    public function test_readiness_endpoint_checks_configured_dependencies(): void
    {
        config([
            'health.checks.database' => true,
            'health.checks.cache' => true,
        ]);

        $this->getJson('/health')
            ->assertOk()
            ->assertExactJson([
                'status' => 'ok',
                'checks' => [
                    'application' => 'ok',
                    'database' => 'ok',
                    'cache' => 'ok',
                ],
            ]);
    }

    public function test_readiness_endpoint_reports_failure_without_exposing_details(): void
    {
        config([
            'health.checks.database' => true,
            'health.checks.cache' => false,
        ]);

        DB::shouldReceive('select')
            ->once()
            ->with('select 1')
            ->andThrow(new RuntimeException('Sensitive connection detail'));

        $this->getJson('/health')
            ->assertServiceUnavailable()
            ->assertJsonMissing(['message' => 'Sensitive connection detail'])
            ->assertExactJson([
                'status' => 'unavailable',
                'checks' => [
                    'application' => 'ok',
                    'database' => 'failed',
                ],
            ]);
    }
}
