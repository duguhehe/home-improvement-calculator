<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class StageElevenReleaseCandidateTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_pages_send_nonce_based_release_security_headers(): void
    {
        $response = $this->get('/')->assertOk();
        $policy = (string) $response->headers->get('Content-Security-Policy');

        $this->assertStringContainsString("default-src 'self'", $policy);
        $this->assertStringContainsString("object-src 'none'", $policy);
        $this->assertStringContainsString("frame-ancestors 'none'", $policy);
        $this->assertStringContainsString("style-src 'self'", $policy);
        $this->assertStringNotContainsString('unsafe-inline', $policy);
        $this->assertMatchesRegularExpression("/script-src 'self' 'nonce-[^']+'/", $policy);
        $response->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('Cross-Origin-Opener-Policy', 'same-origin')
            ->assertHeader('Cross-Origin-Resource-Policy', 'same-origin')
            ->assertHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(), payment=(), usb=()');

        preg_match("/'nonce-([^']+)'/", $policy, $matches);
        $this->assertNotEmpty($matches[1] ?? null);
        $response->assertSee('nonce="'.$matches[1].'"', false);
    }

    public function test_private_and_admin_surfaces_preserve_stricter_cache_and_referrer_headers(): void
    {
        $project = $this->get('/projects/')->assertOk();
        $project->assertHeader('Cache-Control', 'no-store, private')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
            ->assertHeader('X-Frame-Options', 'DENY');

        $admin = $this->get('/admin/login')->assertOk();
        $this->assertStringContainsString('no-store', (string) $admin->headers->get('Cache-Control'));
        $admin->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
            ->assertHeader('X-Frame-Options', 'DENY');
    }

    public function test_secure_requests_issue_an_http_only_same_site_owner_cookie(): void
    {
        $response = $this->postJson('https://localhost/projects/', [
            'name' => 'Release candidate security check',
            'unit_system' => 'imperial',
        ])->assertCreated();

        $cookie = collect($response->headers->all('set-cookie'))->first(
            fn (string $header): bool => str_contains($header, 'project_owner='),
        );
        $this->assertIsString($cookie);
        $this->assertStringContainsString('secure', mb_strtolower($cookie));
        $this->assertStringContainsString('httponly', mb_strtolower($cookie));
        $this->assertStringContainsString('samesite=lax', mb_strtolower($cookie));
    }

    public function test_admin_release_routes_remain_authenticated_and_authorized(): void
    {
        $this->get('/admin/')->assertRedirect(route('admin.login'));
        $nonAdmin = User::factory()->create();
        $this->actingAs($nonAdmin)->get('/admin/')->assertForbidden();
        $admin = User::factory()->adminReader()->create();
        $this->actingAs($admin)->get('/admin/')->assertOk();
    }

    public function test_security_and_accessibility_validators_pass(): void
    {
        $this->artisan('security:validate')->expectsOutputToContain('Security validation passed')->assertSuccessful();
        $this->artisan('accessibility:validate')->expectsOutputToContain('Accessibility validation passed')->assertSuccessful();
    }

    public function test_release_candidate_keeps_all_commercial_features_disabled(): void
    {
        $this->assertTrue(config('monetization.kill_switch'));
        $this->assertSame('disabled', config('monetization.analytics.mode'));
        $this->assertSame('disabled', config('monetization.affiliate.mode'));
        $this->assertSame('disabled', config('monetization.ads.mode'));
        $this->assertFalse(config('monetization.analytics.ingestion_enabled'));

        $this->get('/fence/fence-post-spacing-calculator/')
            ->assertOk()
            ->assertDontSee('data-affiliate-link', false)
            ->assertDontSee('data-ad-slot=', false);
    }
}
