<?php

namespace Tests\Feature;

use App\Models\Calculator;
use App\Models\Redirect;
use App\Models\User;
use App\Services\RedirectService;
use App\Services\StructuredContentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class CmsSecurityAndRedirectTest extends TestCase
{
    use RefreshDatabase;

    public function test_structured_content_allowlist_rejects_executable_and_unknown_content(): void
    {
        $service = app(StructuredContentService::class);
        $this->assertSame([], $service->validate([
            'version' => '1.0.0', 'blocks' => [['type' => 'paragraph', 'text' => 'Safe editorial text.']],
        ]));
        $errors = $service->validate([
            'version' => '1.0.0', 'unexpected' => true,
            'blocks' => [['type' => 'paragraph', 'text' => '<script>alert(1)</script>', 'html' => '<b>unsafe</b>']],
        ]);
        $this->assertTrue(collect($errors)->contains(fn (string $error) => str_contains($error, 'unknown root fields')));
        $this->assertTrue(collect($errors)->contains(fn (string $error) => str_contains($error, 'unknown fields')));
        $this->assertTrue(collect($errors)->contains(fn (string $error) => str_contains($error, 'prohibited executable')));

        $diagramErrors = $service->validate([
            'version' => '1.0.0',
            'blocks' => [[
                'type' => 'diagram', 'heading' => 'Unsafe diagram', 'caption' => 'Caption',
                'variant' => 'executable-map', 'labels' => ['One', 'Two'],
            ]],
        ]);
        $this->assertTrue(collect($diagramErrors)->contains(fn (string $error) => str_contains($error, 'unsupported variant')));
        $this->assertTrue(collect($diagramErrors)->contains(fn (string $error) => str_contains($error, 'three to six labels')));
    }

    public function test_redirects_drop_query_strings_and_reject_external_protected_chain_and_cycle_targets(): void
    {
        $actor = User::factory()->adminEditor()->create();
        $service = app(RedirectService::class);
        $redirect = $service->save([
            'source_path' => '/old-calculator', 'destination_path' => '/fence/fence-post-spacing-calculator/',
            'http_status' => 301, 'is_active' => true, 'note' => 'Moved content',
        ], $actor);

        $this->get('/old-calculator?token=must-not-forward')
            ->assertRedirect('/fence/fence-post-spacing-calculator/')
            ->assertStatus(301);
        $this->assertSame(1, $redirect->fresh()->hit_count);

        foreach ([
            ['source_path' => '/admin', 'destination_path' => '/safe'],
            ['source_path' => '/outside', 'destination_path' => 'https://example.test/path'],
            ['source_path' => '/fence/fence-post-spacing-calculator/', 'destination_path' => '/safe'],
            ['source_path' => '/chain', 'destination_path' => '/old-calculator'],
        ] as $invalid) {
            try {
                $service->save([...$invalid, 'http_status' => 301, 'is_active' => true], $actor);
                $this->fail('Unsafe redirect should be rejected.');
            } catch (ValidationException) {
                $this->assertTrue(true);
            }
        }

        Redirect::query()->create(['source_path' => '/cycle-a', 'destination_path' => '/cycle-b', 'http_status' => 301, 'is_active' => true]);
        $this->expectException(ValidationException::class);
        $service->save(['source_path' => '/cycle-b', 'destination_path' => '/cycle-a', 'http_status' => 301, 'is_active' => true], $actor);
    }

    public function test_draft_is_not_public_and_projects_do_not_expose_admin_or_api_routes(): void
    {
        $calculator = Calculator::query()->where('key', 'paver_base')->sole();
        $calculator->forceFill(['status' => 'draft', 'indexing_status' => 'noindex', 'published_at' => null])->save();

        $this->get($calculator->path)->assertNotFound();
        $this->get('/projects/')->assertOk()->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        $this->get('/admin/projects')->assertNotFound();
        $this->get('/api/projects')->assertNotFound();
    }
}
