<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PaverBasePageTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_calculator_route_renders_canonical_ssr_content_and_interactive_mount(): void
    {
        $response = $this->get('/pavers/paver-base-calculator/');

        $response
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.paver-base').'/">', false)
            ->assertSee('<h1>Paver Base Calculator</h1>', false)
            ->assertSee('data-paver-base-calculator', false)
            ->assertSee('Material estimate — not a structural design.')
            ->assertSee('Each material remains independent')
            ->assertSee('layer_volume_v1')
            ->assertSee('Belgard residential guidance')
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

    public function test_admin_requires_authentication_and_stage_eight_paver_sand_is_published(): void
    {
        $this->get('/admin/calculators')->assertRedirect('/admin/login');
        $this->get('/pavers/paver-sand-calculator/')
            ->assertOk()
            ->assertSee('data-calculator-key="paver_sand"', false);
    }
}
