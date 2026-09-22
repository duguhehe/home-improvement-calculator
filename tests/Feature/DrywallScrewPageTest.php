<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DrywallScrewPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_route_renders_canonical_ssr_guidance_and_interactive_mount(): void
    {
        $response = $this->get('/drywall/drywall-screw-calculator/');

        $response
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.drywall-screw').'/">', false)
            ->assertSee('<h1>Drywall Screw Calculator</h1>', false)
            ->assertSee('data-drywall-screw-calculator', false)
            ->assertSee('Estimate only')
            ->assertSee('fastener_grid_v1')
            ->assertSee('J371/rev. 9-15')
            ->assertSee('Separate joint-side fastening rows')
            ->assertSee('Adjacent panels retain separate edge-fastener rows even on a shared framing member.')
            ->assertSee('Verify current manufacturer instructions')
            ->assertDontSee('universal code compliant')
            ->assertDontSee('noindex, nofollow');
    }

    public function test_query_string_canonicalizes_to_the_clean_trailing_slash_route(): void
    {
        $this->get('/drywall/drywall-screw-calculator/?area=100')
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.drywall-screw').'/">', false)
            ->assertDontSee('area=100');
    }

    public function test_stage_six_admin_route_requires_authentication(): void
    {
        $this->get('/admin/calculators')->assertRedirect('/admin/login');
    }
}
