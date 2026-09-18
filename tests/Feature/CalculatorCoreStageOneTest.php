<?php

namespace Tests\Feature;

use Tests\TestCase;

class CalculatorCoreStageOneTest extends TestCase
{
    public function test_development_preview_is_noindex_and_uses_the_generic_shell(): void
    {
        $response = $this->get('/__dev/calculator-preview');

        $response
            ->assertOk()
            ->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
            ->assertSee('<meta name="robots" content="noindex, nofollow, noarchive">', false)
            ->assertSee('data-calculator-preview', false)
            ->assertSee('Infrastructure preview only. It is not a home-improvement estimate.');
    }

    public function test_stage_five_calculator_route_remains_unavailable(): void
    {
        $this->get('/pavers/paver-base-calculator/')->assertNotFound();
    }

    public function test_calculator_catalog_validation_command_passes(): void
    {
        $this->artisan('calculators:validate')
            ->expectsOutput('Calculator catalog valid: 4 definitions, 4 formulas, 4 rules, 20 fixtures.')
            ->assertSuccessful();
    }
}
