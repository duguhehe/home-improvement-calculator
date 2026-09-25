<?php

namespace Tests\Feature;

use App\Models\CalculationEvent;
use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\CalculatorRuleSet;
use App\Models\Guide;
use App\Models\InternalLink;
use App\Models\Material;
use App\Models\MaterialPackage;
use App\Models\Redirect;
use App\Models\Source;
use App\Models\User;
use App\Services\AnalyticsEventDictionary;
use App\Services\MonetizationPolicy;
use App\Services\PublicPageCache;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Testing\TestResponse;
use InvalidArgumentException;
use Tests\TestCase;

class StageTenMonetizationAnalyticsTest extends TestCase
{
    use RefreshDatabase;

    public function test_default_kill_switch_leaves_calculators_functional_without_commercial_output(): void
    {
        $response = $this->get('/fence/fence-post-spacing-calculator/')->assertOk();
        $response->assertSee('data-calculator-key="fence_post_spacing"', false)
            ->assertDontSee('data-affiliate-link', false)
            ->assertDontSee('data-ad-slot=', false);
        $this->assertTrue(config('monetization.kill_switch'));
        $this->assertSame('disabled', config('monetization.analytics.mode'));
    }

    public function test_event_dictionary_contains_the_exact_versioned_privacy_contract(): void
    {
        $dictionary = app(AnalyticsEventDictionary::class)->all();
        $this->assertSame('1.0.0', $dictionary['dictionaryVersion']);
        $this->assertCount(13, $dictionary['events']);
        $this->assertContains('rawInput', $dictionary['forbiddenFields']);
        $this->assertContains('shareToken', $dictionary['forbiddenFields']);
        foreach ($dictionary['events'] as $event) {
            $this->assertSame('analytics', $event['consentCategory']);
            $this->assertSame('aggregate_90_days', $event['retentionClassification']);
            $this->assertNotEmpty($event['purpose']);
            $this->assertEmpty(array_diff($event['requiredFields'], $event['allowedFields']));
        }
    }

    public function test_ingestion_is_fail_closed_without_explicit_configuration_and_consent(): void
    {
        $envelope = $this->successEnvelope();
        $this->postJson('/analytics/events', $envelope)->assertNotFound();

        $this->enableFirstPartyIngestion();
        $this->withHeader('Origin', config('app.url'))->postJson('/analytics/events', $envelope)->assertForbidden();
        $this->withHeaders([
            'Origin' => 'https://untrusted.example',
            'X-Analytics-Consent' => 'granted',
        ])->postJson('/analytics/events', $envelope)->assertForbidden();
        $this->assertDatabaseCount('calculation_events', 0);
    }

    public function test_ingestion_stores_only_allowlisted_minimized_fields(): void
    {
        $this->enableFirstPartyIngestion();
        $this->analyticsPost($this->successEnvelope())->assertAccepted()->assertJson(['accepted' => true]);

        $event = CalculationEvent::query()->sole();
        $this->assertSame('calculation_succeeded', $event->event_type);
        $this->assertSame('imperial', $event->unit_system);
        $this->assertNull($event->anonymous_session_id);
        $this->assertNull($event->country_code);
        $this->assertNull($event->input_shape_json);
        $this->assertSame('fence_post_spacing', $event->context_json['calculator_key']);
        $this->assertSame('1.0.0', $event->context_json['formula_version']);
        $this->assertStringNotContainsString('measurement', json_encode($event->toArray(), JSON_THROW_ON_ERROR));
    }

    public function test_ingestion_rejects_unknown_version_extra_sensitive_and_oversized_payloads(): void
    {
        $this->enableFirstPartyIngestion();
        $cases = [
            ['eventKey' => 'unknown_event', 'schemaVersion' => '1.0.0', 'payload' => []],
            ['eventKey' => 'calculation_succeeded', 'schemaVersion' => '2.0.0', 'payload' => ['calculatorKey' => 'fence_post_spacing', 'unitSystem' => 'imperial']],
            ['eventKey' => 'calculation_succeeded', 'schemaVersion' => '1.0.0', 'payload' => ['calculatorKey' => 'fence_post_spacing', 'unitSystem' => 'imperial', 'extra' => 'no']],
            ['eventKey' => 'calculation_succeeded', 'schemaVersion' => '1.0.0', 'payload' => ['calculatorKey' => 'fence_post_spacing', 'unitSystem' => 'imperial', 'rawInput' => '12 ft']],
            [
                'eventKey' => 'calculation_validation_failed',
                'schemaVersion' => '1.0.0',
                'payload' => [
                    'calculatorKey' => 'fence_post_spacing',
                    'unitSystem' => 'imperial',
                    'validationErrorCodes' => array_map(fn (int $index) => 'error_'.$index.'_'.str_repeat('x', 108), range(1, 20)),
                ],
            ],
        ];
        foreach ($cases as $case) {
            $this->analyticsPost($case)->assertUnprocessable();
        }
        $this->assertDatabaseCount('calculation_events', 0);
    }

    public function test_project_and_share_identifiers_cannot_enter_analytics(): void
    {
        $this->enableFirstPartyIngestion();
        foreach (['projectId', 'shareToken', 'ownerToken', 'freeText'] as $field) {
            $this->analyticsPost([
                'eventKey' => 'result_shared',
                'schemaVersion' => '1.0.0',
                'payload' => ['pageCategory' => 'project', $field => 'secret-value'],
            ])->assertUnprocessable();
        }
        $this->assertDatabaseCount('calculation_events', 0);
    }

    public function test_admin_funnel_is_authorized_aggregated_filterable_and_handles_empty_data(): void
    {
        $admin = User::factory()->adminReader()->create();
        $this->get('/admin/analytics')->assertRedirect(route('admin.login'));
        $this->actingAs($admin)->get('/admin/analytics')->assertOk()->assertSee('No privacy-minimized events');

        $calculator = Calculator::query()->where('key', 'fence_post_spacing')->sole();
        foreach (['calculator_view', 'calculation_started', 'calculation_started', 'calculation_succeeded', 'project_item_added'] as $type) {
            CalculationEvent::query()->create([
                'calculator_id' => $calculator->id,
                'event_type' => $type,
                'schema_version' => '1.0.0',
                'context_json' => ['calculator_key' => $calculator->key],
            ]);
        }
        $response = $this->actingAs($admin)->get('/admin/analytics?calculator=fence_post_spacing')->assertOk();
        $response->assertSee('Calculator views')->assertSee('50.0%')->assertSee('100.0%');
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));

        $category = $calculator->category()->firstOrFail();
        $this->actingAs($admin)->get('/admin/analytics?category='.$category->key)->assertOk()->assertSee('fence_post_spacing');
        $this->actingAs($admin)->get('/admin/analytics?from='.now()->addDay()->toDateString())
            ->assertOk()
            ->assertSee('No privacy-minimized events');
    }

    public function test_csv_export_is_aggregate_private_and_formula_injection_safe(): void
    {
        $admin = User::factory()->adminReader()->create();
        CalculationEvent::query()->create(['event_type' => '=2+3', 'schema_version' => '1.0.0']);

        $response = $this->actingAs($admin)->get('/admin/analytics/export')->assertOk();
        $content = $response->streamedContent();
        $this->assertStringContainsString("'=2+3", $content);
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        $this->assertStringNotContainsString('token', mb_strtolower($content));
    }

    public function test_affiliate_and_ad_components_require_flags_consent_hooks_and_safe_configuration(): void
    {
        config()->set('monetization.kill_switch', false);
        config()->set('monetization.affiliate.mode', 'mock');
        config()->set('monetization.affiliate.approved_destinations.mock_materials', 'https://example.invalid/materials');
        config()->set('monetization.ads.mode', 'mock');
        config()->set('monetization.analytics.mode', 'mock');

        $response = $this->get('/__dev/monetization-preview')->assertOk();
        $response->assertSee('rel="sponsored nofollow noopener"', false)
            ->assertSee('data-affiliate-mock', false)
            ->assertSee('data-ad-slot="calculator_content_end"', false)
            ->assertSee('data-consent-accept', false)
            ->assertSee('data-consent-reject', false)
            ->assertDontSee('<script src="http', false);

        $this->expectException(InvalidArgumentException::class);
        app(MonetizationPolicy::class)->assertSafeHttpsUrl('javascript:alert(1)');
    }

    public function test_forbidden_ad_placement_and_missing_affiliate_destination_fail_closed(): void
    {
        config()->set('monetization.kill_switch', false);
        config()->set('monetization.ads.mode', 'mock');
        config()->set('monetization.affiliate.mode', 'configured');
        $policy = app(MonetizationPolicy::class);
        $this->assertNull($policy->affiliateDestination('missing'));
        $this->expectException(InvalidArgumentException::class);
        $policy->adPlacement('between_input_and_primary_result', 'calculator');
    }

    public function test_public_cache_hits_and_content_changes_invalidate_without_caching_query_state(): void
    {
        Cache::clear();
        $this->get('/')->assertOk()->assertHeader('X-Application-Cache', 'MISS');
        $this->get('/')->assertOk()->assertHeader('X-Application-Cache', 'HIT');

        $guide = Guide::query()->firstOrFail();
        $guide->touch();
        $this->get('/')->assertOk()->assertHeader('X-Application-Cache', 'MISS');

        $query = $this->get('/?example=1')->assertOk()->assertHeader('X-Application-Cache', 'BYPASS');
        $this->assertStringContainsString('private', (string) $query->headers->get('Cache-Control'));
        $query->assertSee('<meta name="robots" content="noindex, follow">', false);
    }

    public function test_all_publishing_and_catalog_dependencies_advance_cache_generation(): void
    {
        $cache = app(PublicPageCache::class);
        $material = Material::query()->firstOrFail();
        $materialPackage = MaterialPackage::query()->create([
            'material_id' => $material->getKey(),
            'key' => 'stage-ten-cache-test-package',
            'name' => 'Stage 10 cache test package',
            'quantity_si' => 1,
            'quantity_unit' => $material->base_unit,
            'version' => '1.0.0',
            'status' => 'draft',
            'is_active' => true,
        ]);
        $models = [
            Calculator::query()->firstOrFail(),
            CalculatorCategory::query()->firstOrFail(),
            Guide::query()->firstOrFail(),
            Redirect::query()->create(['source_path' => '/cache-test', 'destination_path' => '/', 'http_status' => 301, 'is_active' => false]),
            $material,
            $materialPackage,
            CalculatorRuleSet::query()->firstOrFail(),
            InternalLink::query()->firstOrFail(),
            Source::query()->firstOrFail(),
        ];
        foreach ($models as $model) {
            $before = $cache->generation();
            $model->touch();
            $this->assertNotSame($before, $cache->generation(), $model::class);
        }
    }

    public function test_related_navigation_exposes_only_stable_minimized_event_keys(): void
    {
        $calculator = $this->get('/fence/fence-post-spacing-calculator/')->assertOk();
        $calculator->assertSee('data-product-event="guide_clicked"', false)
            ->assertSee('data-product-event="related_calculator_clicked"', false)
            ->assertSee('data-product-target-key="measure_fence_project"', false);

        $guide = $this->get('/guides/how-to-measure-a-fence-project/')->assertOk();
        $guide->assertSee('data-product-event="related_calculator_clicked"', false)
            ->assertSee('data-product-target-key="fence_post_spacing"', false);
    }

    public function test_private_project_admin_share_and_print_surfaces_never_expose_ads_or_public_cache(): void
    {
        $admin = User::factory()->adminReader()->create();
        $adminResponse = $this->actingAs($admin)->get('/admin/analytics')->assertOk();
        $this->assertStringContainsString('private', (string) $adminResponse->headers->get('Cache-Control'));

        $projectResponse = $this->get('/projects/')->assertOk();
        $this->assertStringContainsString('private', (string) $projectResponse->headers->get('Cache-Control'));
        $projectResponse->assertDontSee('data-ad-slot=', false)->assertDontSee('data-affiliate-link', false);
    }

    public function test_stage_ten_commands_validate_and_prune_with_bounded_retention(): void
    {
        $this->artisan('monetization:validate')->expectsOutputToContain('13 events')->assertSuccessful();
        $event = CalculationEvent::query()->create([
            'event_type' => 'calculator_view',
            'schema_version' => '1.0.0',
        ]);
        $event->forceFill(['created_at' => now()->subDays(91), 'updated_at' => now()->subDays(91)])->saveQuietly();
        $this->artisan('analytics:prune')->expectsOutputToContain('Pruned 1 analytics event')->assertSuccessful();
        $this->artisan('analytics:prune', ['--days' => 0])->assertFailed();
    }

    /** @return array{eventKey: string, schemaVersion: string, payload: array<string, string>} */
    private function successEnvelope(): array
    {
        return [
            'eventKey' => 'calculation_succeeded',
            'schemaVersion' => '1.0.0',
            'payload' => ['calculatorKey' => 'fence_post_spacing', 'unitSystem' => 'imperial', 'pageCategory' => 'calculator'],
        ];
    }

    private function enableFirstPartyIngestion(): void
    {
        config()->set('monetization.kill_switch', false);
        config()->set('monetization.analytics.mode', 'first_party');
        config()->set('monetization.analytics.ingestion_enabled', true);
    }

    /** @param array<string, mixed> $envelope */
    private function analyticsPost(array $envelope): TestResponse
    {
        return $this->withHeaders([
            'Origin' => rtrim((string) config('app.url'), '/'),
            'X-Analytics-Consent' => 'granted',
        ])->postJson('/analytics/events', $envelope);
    }
}
