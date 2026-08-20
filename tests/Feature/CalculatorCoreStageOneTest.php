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

    public function test_stage_two_calculator_routes_remain_unavailable(): void
    {
        $this->get('/fence/fence-post-spacing-calculator/')->assertNotFound();
        $this->get('/flooring/flooring-box-calculator/')->assertNotFound();
    }

    public function test_calculator_catalog_validation_command_passes(): void
    {
        $this->artisan('calculators:validate')
            ->expectsOutput('Calculator catalog valid: 1 definition, 1 formula, 2 fixtures.')
            ->assertSuccessful();
    }
}
