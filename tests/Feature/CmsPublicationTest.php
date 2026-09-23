<?php

namespace Tests\Feature;

use App\Models\Calculator;
use App\Models\CalculatorRuleSet;
use App\Models\User;
use App\Services\CalculatorPublicationService;
use Database\Seeders\CmsPrototypeSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use LogicException;
use Tests\TestCase;

class CmsPublicationTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_visibility_sitemap_and_preview_follow_publication_state(): void
    {
        $calculator = Calculator::query()->where('key', 'flooring_box')->sole();
        $publisher = User::factory()->adminPublisher()->create();

        $this->get($calculator->path)->assertOk()->assertDontSee('noindex, nofollow');
        $this->get('/sitemap.xml')->assertOk()->assertSee($calculator->path);

        app(CalculatorPublicationService::class)->unpublish($calculator, $publisher);
        $this->get($calculator->path)->assertNotFound();
        $this->get('/sitemap.xml')->assertOk()->assertDontSee($calculator->path);
        $this->actingAs($publisher)->get(route('admin.calculators.preview', $calculator))->assertOk()->assertSee('Editorial preview');
    }

    public function test_publication_fails_closed_for_definition_formula_source_and_rule_drift(): void
    {
        $publisher = User::factory()->adminPublisher()->create();
        $service = app(CalculatorPublicationService::class);

        $formulaDrift = Calculator::query()->where('key', 'fence_post_spacing')->sole();
        $service->unpublish($formulaDrift, $publisher);
        $formulaDrift->forceFill(['formula_version' => '99.0.0'])->save();
        $this->assertContains('The calculator formula key/version does not match its definition.', $service->validationErrors($formulaDrift));
        $this->expectException(ValidationException::class);
        $service->publish($formulaDrift, $publisher);
    }

    public function test_publication_detects_missing_source_and_stale_rule_without_changing_state(): void
    {
        $publisher = User::factory()->adminPublisher()->create();
        $service = app(CalculatorPublicationService::class);
        $calculator = Calculator::query()->where('key', 'drywall_screw')->sole();
        $service->unpublish($calculator, $publisher);
        $calculator->sources()->detach();
        $calculator->ruleSets()->firstOrFail()->forceFill(['rules_json' => ['tampered' => true]])->save();

        $errors = $service->validationErrors($calculator);
        $this->assertContains('At least one required source is needed before publication.', $errors);
        $this->assertTrue(collect($errors)->contains(fn (string $error) => str_contains($error, 'stale, invalid, or unavailable')));
        try {
            $service->publish($calculator, $publisher);
            $this->fail('Publication should fail closed.');
        } catch (ValidationException) {
            $this->assertSame('draft', $calculator->fresh()->status);
            $this->assertSame('noindex', $calculator->fresh()->indexing_status);
        }
    }

    public function test_publication_rejects_a_manifest_with_a_valid_digest_but_stale_source_fingerprint(): void
    {
        $manifest = json_decode((string) file_get_contents(resource_path('data/calculator-manifest.json')), true, flags: JSON_THROW_ON_ERROR);
        $manifest['sourceFiles'][0]['sha256'] = str_repeat('0', 64);
        unset($manifest['digest']);
        $manifest['digest'] = hash('sha256', json_encode(
            $manifest,
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR,
        ));
        $path = tempnam(sys_get_temp_dir(), 'calculator-manifest-');
        $this->assertNotFalse($path);
        file_put_contents($path, json_encode($manifest, JSON_THROW_ON_ERROR));
        config()->set('calculators.manifest_path', $path);

        try {
            $publisher = User::factory()->adminPublisher()->create();
            $calculator = Calculator::query()->where('key', 'flooring_box')->sole();
            $service = app(CalculatorPublicationService::class);
            $service->unpublish($calculator, $publisher);

            $this->assertContains('The code-owned calculator manifest source fingerprint is stale.', $service->validationErrors($calculator));
            try {
                $service->publish($calculator, $publisher);
                $this->fail('A stale code-owned source fingerprint must block publication.');
            } catch (ValidationException) {
                $this->assertSame('draft', $calculator->fresh()->status);
            }
        } finally {
            unlink($path);
        }
    }

    public function test_seed_is_idempotent_and_does_not_overwrite_admin_edits(): void
    {
        $calculator = Calculator::query()->where('key', 'paver_base')->sole();
        $calculator->forceFill(['title' => 'Editorially reviewed title'])->save();

        $this->seed(CmsPrototypeSeeder::class);

        $this->assertSame('Editorially reviewed title', $calculator->fresh()->title);
        $this->assertSame(20, Calculator::query()->count());
    }

    public function test_calculators_validate_fails_when_a_published_record_drifts(): void
    {
        Calculator::query()->where('key', 'fence_post_spacing')->update(['formula_version' => '99.0.0']);

        $this->artisan('calculators:validate')
            ->expectsOutputToContain('fence_post_spacing:')
            ->assertFailed();
    }

    public function test_seed_rejects_rule_payload_drift_without_a_version_bump(): void
    {
        $rule = CalculatorRuleSet::query()->firstOrFail();
        $rule->forceFill(['rules_json' => ['unversioned_change' => true]])->save();

        $this->expectException(LogicException::class);
        $this->seed(CmsPrototypeSeeder::class);
    }
}
