<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FencePostSpacingPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_calculator_route_renders_canonical_ssr_content_and_interactive_mount(): void
    {
        $response = $this->get('/fence/fence-post-spacing-calculator/');

        $response
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.fence-post-spacing').'/">', false)
            ->assertSee('<h1>Fence Post Spacing Calculator</h1>', false)
            ->assertSee('data-fence-post-spacing-calculator', false)
            ->assertSee('How to use it')
            ->assertSee('linear_equal_spacing_v1')
            ->assertDontSee('noindex, nofollow');
    }

    public function test_query_string_does_not_create_a_second_canonical_result_url(): void
    {
        $this->get('/fence/fence-post-spacing-calculator/?length=25')
            ->assertOk()
            ->assertSee('<link rel="canonical" href="'.route('calculators.fence-post-spacing').'/">', false)
            ->assertDontSee('length=25');
    }

    public function test_home_navigation_keeps_the_stage_two_calculator_available(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertSee(route('calculators.fence-post-spacing'));
    }
}
