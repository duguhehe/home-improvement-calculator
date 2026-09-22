<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FlooringBoxPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_calculator_route_renders_canonical_ssr_content_and_interactive_mount(): void
    {
        $response = $this->get('/flooring/flooring-box-calculator/');

        $response
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.flooring-box').'/">', false)
            ->assertSee('<h1>Flooring Box Calculator</h1>', false)
            ->assertSee('data-flooring-box-calculator', false)
            ->assertSee('How to use it')
            ->assertSee('coverage_package_v1')
            ->assertSee('From net area to whole boxes')
            ->assertDontSee('noindex, nofollow');
    }

    public function test_query_string_canonicalizes_to_the_clean_trailing_slash_route(): void
    {
        $this->get('/flooring/flooring-box-calculator/?room=120')
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.flooring-box').'/">', false)
            ->assertDontSee('room=120');
    }

    public function test_stage_six_admin_route_requires_authentication(): void
    {
        $this->get('/admin/calculators')->assertRedirect('/admin/login');
    }
}
