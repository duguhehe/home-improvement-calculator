<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ErrorPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_not_found_response_uses_the_public_error_shell(): void
    {
        $this->get('/this-page-does-not-exist')
            ->assertNotFound()
            ->assertSee('Page not found')
            ->assertSee('Return home');
    }

    public function test_server_error_template_does_not_expose_diagnostics(): void
    {
        $contents = view('errors.500')->render();

        $this->assertStringContainsString('Something went wrong', $contents);
        $this->assertStringNotContainsString('Stack trace', $contents);
    }
}
