<?php

namespace Tests\Feature;

use Tests\TestCase;

class PaverBasePageTest extends TestCase
{
    public function test_public_calculator_route_renders_canonical_ssr_content_and_interactive_mount(): void
    {
        $response = $this->get('/pavers/paver-base-calculator/');

        $response
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.paver-base').'/">', false)
            ->assertSee('<h1>Paver Base Calculator</h1>', false)
            ->assertSee('data-paver-base-calculator', false)
            ->assertSee('Material estimate — not a structural design.')
            ->assertSee('Three volumes, three meanings')
            ->assertSee('layer_volume_v1')
            ->assertSee('Belgard residential installation guidance')
            ->assertSee('The calculator never converts a Proctor or relative-compaction percentage into a volume multiplier.')
            ->assertDontSee('noindex, nofollow');
    }

    public function test_query_string_canonicalizes_to_the_clean_trailing_slash_route(): void
    {
        $this->get('/pavers/paver-base-calculator/?area=100')
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.paver-base').'/">', false)
            ->assertDontSee('area=100');
    }

    public function test_stage_six_admin_and_other_paver_calculator_routes_are_not_exposed(): void
    {
        $this->get('/admin/calculators')->assertNotFound();
        $this->get('/pavers/paver-sand-calculator/')->assertNotFound();
    }
}
