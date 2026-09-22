<?php

namespace Tests\Feature;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\Material;
use App\Models\Source;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use LogicException;
use Tests\TestCase;

class CmsAdministrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_is_rate_limited_generic_and_admin_only(): void
    {
        $response = $this->get('/admin/login');
        $response
            ->assertOk()
            ->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
            ->assertSee('Administration sign in');
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('private', (string) $response->headers->get('Cache-Control'));

        User::factory()->create(['email' => 'person@example.test', 'password' => Hash::make('test-password')]);
        $this->post('/admin/login', ['email' => 'person@example.test', 'password' => 'test-password'])
            ->assertSessionHasErrors('email');
        $this->assertGuest();

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->post('/admin/login', ['email' => 'missing@example.test', 'password' => 'invalid-password']);
        }
        $this->post('/admin/login', ['email' => 'missing@example.test', 'password' => 'invalid-password'])->assertTooManyRequests();
    }

    public function test_admin_roles_separate_read_edit_and_publish_permissions(): void
    {
        $reader = User::factory()->adminReader()->create();
        $editor = User::factory()->adminEditor()->create();
        $publisher = User::factory()->adminPublisher()->create();

        $this->actingAs($reader)->get('/admin/calculators')->assertOk()->assertSee('Calculators');
        $this->actingAs($reader)->get('/admin/materials/create')->assertForbidden();
        $this->actingAs($editor)->post('/admin/calculators/1/unpublish')->assertForbidden();

        $this->actingAs($editor)->post('/admin/materials', [
            'key' => 'test_material', 'name' => 'Test material', 'category' => 'test', 'base_unit' => 'count',
            'default_density_kg_m3' => null, 'attributes_json' => '{}', 'status' => 'draft', 'is_active' => '1',
            'source_id' => null,
        ])->assertRedirect();
        $this->assertDatabaseHas('materials', ['key' => 'test_material']);
        $this->assertDatabaseHas('audit_logs', ['actor_id' => $editor->id, 'action' => 'create', 'entity_type' => Material::class]);

        $calculator = Calculator::query()->where('key', 'fence_post_spacing')->sole();
        $this->actingAs($publisher)->post(route('admin.calculators.unpublish', $calculator), ['confirm' => '1'])->assertRedirect();
        $this->assertSame('draft', $calculator->fresh()->status);
    }

    public function test_all_required_resource_indexes_and_preview_are_protected_and_noindex(): void
    {
        $admin = User::factory()->adminReader()->create();
        foreach (['categories', 'calculators', 'guides', 'internal-links', 'redirects', 'materials', 'packages', 'sources', 'rule-sets'] as $resource) {
            $this->actingAs($admin)->get("/admin/{$resource}")
                ->assertOk()
                ->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        }

        $calculator = Calculator::query()->firstOrFail();
        $this->actingAs($admin)->get(route('admin.calculators.preview', $calculator))
            ->assertOk()
            ->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
            ->assertSee('Editorial preview')
            ->assertSee('<meta name="robots" content="noindex, nofollow, noarchive">', false);

        $category = CalculatorCategory::query()->firstOrFail();
        $category->forceFill(['status' => 'draft', 'published_at' => null, 'summary' => 'Unpublished category preview'])->save();
        $this->actingAs($admin)->get(route('admin.resources.preview', ['categories', $category]))
            ->assertOk()
            ->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
            ->assertSee('Unpublished category preview')
            ->assertSee('Editorial preview');
        $this->post('/admin/logout');
        $this->get(route('admin.resources.preview', ['categories', $category]))
            ->assertRedirect(route('admin.login'))
            ->assertDontSee('Unpublished category preview');
    }

    public function test_audit_logs_are_append_only_and_secret_fields_are_redacted(): void
    {
        $admin = User::factory()->adminReader()->create();
        $log = app(AuditLogger::class)->record($admin, 'test', $admin, [
            'title' => 'Before', 'password' => 'never-store-this', 'api_token' => 'never-store-this-either',
        ], ['title' => 'After']);

        $this->assertArrayNotHasKey('password', $log->before_summary);
        $this->assertArrayNotHasKey('api_token', $log->before_summary);
        $this->actingAs($admin)->get(route('admin.audit-logs.show', $log))->assertOk()->assertDontSee('never-store-this');

        $this->expectException(LogicException::class);
        $log->delete();
    }

    public function test_published_dependencies_cannot_be_edited_behind_live_calculators(): void
    {
        $editor = User::factory()->adminEditor()->create();
        $publisher = User::factory()->adminPublisher()->create();
        $calculator = Calculator::query()->where('key', 'drywall_screw')->sole();
        $source = $calculator->sources()->firstOrFail();
        $category = $calculator->category;
        $rule = $calculator->ruleSets()->firstOrFail();

        $this->actingAs($editor)->put(route('admin.resources.update', ['sources', $source]), [])
            ->assertSessionHasErrors('record');
        $this->actingAs($editor)->put(route('admin.resources.update', ['categories', $category]), [])
            ->assertSessionHasErrors('record');
        $this->actingAs($editor)->delete(route('admin.resources.destroy', ['sources', $source]), ['confirm' => '1'])
            ->assertSessionHasErrors('record');
        $this->actingAs($publisher)->post(route('admin.resources.transition', ['sources', $source, 'unpublish']), ['confirm' => '1'])
            ->assertSessionHasErrors('record');
        $this->actingAs($publisher)->post(route('admin.resources.transition', ['rule-sets', $rule, 'archive']), ['confirm' => '1'])
            ->assertSessionHasErrors('record');
        $this->assertSame('published', $source->fresh()->status);
        $this->assertSame('published', $rule->fresh()->status);
        $this->assertSame('published', $calculator->fresh()->status);
    }

    public function test_destructive_publication_actions_require_explicit_confirmation(): void
    {
        $publisher = User::factory()->adminPublisher()->create();
        $calculator = Calculator::query()->where('key', 'flooring_box')->sole();

        $this->actingAs($publisher)->get(route('admin.resources.edit', ['calculators', $calculator]))
            ->assertOk()
            ->assertSee('Confirm public withdrawal')
            ->assertSee('Confirm archive')
            ->assertSee('Confirm removal');

        $this->actingAs($publisher)->post(route('admin.calculators.unpublish', $calculator))
            ->assertSessionHasErrors('confirm');
        $this->actingAs($publisher)->post(route('admin.calculators.archive', $calculator))
            ->assertSessionHasErrors('confirm');
        $this->actingAs($publisher)->delete(route('admin.resources.destroy', ['calculators', $calculator]))
            ->assertSessionHasErrors('confirm');
        $this->assertSame('published', $calculator->fresh()->status);
    }

    public function test_generic_publication_requires_publisher_permission_and_provenance(): void
    {
        $editor = User::factory()->adminEditor()->create();
        $publisher = User::factory()->adminPublisher()->create();
        $material = Material::query()->create([
            'key' => 'density_test', 'name' => 'Density test', 'category' => 'test', 'base_unit' => 'kg',
            'default_density_kg_m3' => 1000, 'attributes_json' => [], 'status' => 'draft', 'is_active' => true,
        ]);

        $this->actingAs($editor)->post(route('admin.resources.transition', ['materials', $material, 'publish']))->assertForbidden();
        $this->actingAs($publisher)->post(route('admin.resources.transition', ['materials', $material, 'publish']))
            ->assertSessionHasErrors('publication');

        $source = Source::query()->published()->where('is_active', true)->firstOrFail();
        $material->forceFill(['source_id' => $source->id])->save();
        $this->actingAs($publisher)->post(route('admin.resources.transition', ['materials', $material, 'publish']))
            ->assertRedirect();
        $this->assertSame('published', $material->fresh()->status);
    }

    public function test_admin_account_is_provisioned_interactively_without_a_default_password(): void
    {
        $testPassword = 'Aa1!'.bin2hex(random_bytes(12));
        $this->artisan('admin:create', ['--role' => 'publisher'])
            ->expectsQuestion('Name', 'Stage Six Publisher')
            ->expectsQuestion('Email', 'publisher@example.test')
            ->expectsQuestion('Password', $testPassword)
            ->expectsQuestion('Confirm password', $testPassword)
            ->expectsOutputToContain('created with the publisher role')
            ->assertSuccessful();

        $user = User::query()->where('email', 'publisher@example.test')->sole();
        $this->assertTrue($user->can_access_admin);
        $this->assertTrue($user->can_edit_content);
        $this->assertTrue($user->can_publish_content);
        $this->assertTrue(Hash::check($testPassword, $user->password));
        $this->assertDatabaseHas('audit_logs', ['action' => 'admin_create', 'entity_id' => $user->id]);
    }
}
