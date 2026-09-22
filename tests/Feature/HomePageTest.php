<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HomePageTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_page_renders_the_configured_product_shell(): void
    {
        config(['app.name' => 'Configured Application Name']);

        $response = $this->get('/');

        $response
            ->assertOk()
            ->assertSee('Configured Application Name')
            ->assertSee('Plan materials, quantities and costs for your home improvement project.')
            ->assertSee('width=device-width, initial-scale=1', false)
            ->assertSee('Skip to content');
    }

    public function test_only_approved_prototype_routes_are_exposed(): void
    {
        $this->get('/fence/fence-post-spacing-calculator/')->assertOk();
        $this->get('/flooring/flooring-box-calculator/')->assertOk();
        $this->get('/drywall/drywall-screw-calculator/')->assertOk();
        $this->get('/pavers/paver-base-calculator/')->assertOk();
        $this->get('/admin/calculators')->assertRedirect('/admin/login');
    }

    public function test_private_storage_routes_are_not_exposed_in_stage_zero(): void
    {
        $routes = app('router')->getRoutes();

        $this->assertNull($routes->getByName('storage.local'));
        $this->assertNull($routes->getByName('storage.local.upload'));
    }
}
