<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CalculatorCoreStageOneTest extends TestCase
{
    use RefreshDatabase;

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

    public function test_stage_six_admin_route_requires_authentication(): void
    {
        $this->get('/admin/calculators')->assertRedirect('/admin/login');
    }

    public function test_calculator_catalog_validation_command_passes(): void
    {
        $this->artisan('calculators:validate')
            ->expectsOutput('Calculator catalog valid: 5 definitions, 5 formulas, 8 rules, 30 fixtures.')
            ->expectsOutput('CMS catalog valid: 4 published calculators.')
            ->assertSuccessful();
    }
}
