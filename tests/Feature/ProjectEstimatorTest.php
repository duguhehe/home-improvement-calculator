<?php

namespace Tests\Feature;

use App\Models\Calculator;
use App\Models\Project;
use App\Models\ProjectItemSnapshot;
use App\Services\CalculatorManifestService;
use App\Services\JsonDataComparator;
use App\Services\ProjectEstimatorService;
use App\Services\ProjectSnapshotValidator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use LogicException;
use Tests\TestCase;

class ProjectEstimatorTest extends TestCase
{
    use RefreshDatabase;

    private function createOwnedProject(): Project
    {
        $response = $this->postJson('/projects/', ['name' => 'Kitchen floor', 'unit_system' => 'imperial'])->assertCreated();
        $cookie = collect($response->headers->getCookies())->first(fn ($candidate) => $candidate->getName() === 'project_owner');
        $this->assertNotNull($cookie);
        $this->withUnencryptedCookie('project_owner', $cookie->getValue());
        $this->withCredentials();

        return Project::findOrFail($response->json('projectId'));
    }

    /** @return array<string, mixed> */
    private function validSnapshot(Calculator $calculator): array
    {
        $manifest = app(CalculatorManifestService::class)->load();

        return [
            'schemaVersion' => '1.0.0',
            'calculatorKey' => $calculator->key,
            'definition' => ['key' => $calculator->definition_key, 'version' => $calculator->definition_version],
            'formula' => ['key' => $calculator->formula_key, 'version' => $calculator->formula_version],
            'manifest' => ['schemaVersion' => $manifest['schemaVersion'], 'digest' => $manifest['digest']],
            'unitSystem' => 'imperial',
            'rawInput' => ['included_areas' => [['length' => '10 ft', 'width' => '12 ft', 'unit' => 'ft']]],
            'normalizedInput' => ['included_areas' => [['length' => 3.048, 'width' => 3.6576]]],
            'result' => [
                'ok' => true, 'calculatorKey' => $calculator->key,
                'formula' => ['key' => $calculator->formula_key, 'version' => $calculator->formula_version],
                'unitSystem' => 'imperial',
                'metrics' => [['key' => 'boxes', 'label' => 'Boxes', 'value' => 6, 'unit' => 'each', 'precision' => 'whole_item_up']],
                'shoppingList' => [['key' => 'flooring_boxes', 'label' => 'Flooring boxes', 'requiredQuantity' => 11.148, 'purchaseQuantity' => 12, 'unit' => 'm2', 'packageCount' => 6]],
                'steps' => ['Estimate whole boxes.'], 'assumptions' => ['Product coverage is user-supplied.'], 'warnings' => [], 'errors' => [],
                'provenance' => ['formula' => ['key' => $calculator->formula_key, 'version' => $calculator->formula_version], 'rules' => [], 'materials' => []],
            ],
            'viewModel' => ['ok' => true, 'statusMessage' => 'Estimate ready.', 'sections' => [['key' => 'primary', 'title' => 'Purchase', 'metrics' => [['key' => 'boxes', 'label' => 'Boxes', 'value' => '6', 'unit' => 'each']]]], 'shoppingList' => [], 'steps' => [], 'assumptions' => [], 'warnings' => [], 'errors' => [], 'provenanceLabel' => $calculator->formula_key],
            'calculatedAt' => now()->toISOString(),
        ];
    }

    /** @return array<string, mixed> */
    private function validShopping(Project $project): array
    {
        $item = $project->items()->firstOrFail();
        $snapshotId = $item->current_snapshot_id;

        return [
            'schemaVersion' => '1.0.0',
            'sourceRevision' => $project->fresh()->revision,
            'sourceSnapshotIds' => [$snapshotId],
            'lines' => [[
                'compatibilityKey' => '["flooring_boxes","confirmed-product"]',
                'materialKey' => 'flooring_boxes', 'label' => 'Flooring boxes', 'unit' => 'm2',
                'requiredQuantity' => 11.148, 'purchaseQuantity' => 12.0,
                'packageQuantity' => 2.0, 'packageCount' => 6,
                'unitPrice' => ['currency' => 'USD', 'minorUnits' => 100],
                'estimatedCost' => ['currency' => 'USD', 'minorUnits' => 600],
                'priced' => true,
                'sourceItemIds' => [$item->id], 'sourceSnapshotIds' => [$snapshotId],
                'sourceLineKeys' => ['flooring_boxes'], 'specification' => '2 m2 box', 'region' => '',
                'displayRequired' => '11.148 m2', 'displayPurchased' => '12 m2', 'displayCost' => 'USD 6.00',
            ]],
            'subtotals' => [['currency' => 'USD', 'minorUnits' => 600]],
            'overallEstimate' => ['currency' => 'USD', 'minorUnits' => 600],
            'unpricedCount' => 0,
            'subtotalLabels' => ['USD 6.00'], 'overallLabel' => 'USD 6.00',
            'sourceSelections' => [$item->id => ['flooring_boxes' => ['productIdentity' => 'confirmed-product']]],
        ];
    }

    public function test_project_schema_and_owner_cookie_hash_and_privacy_headers(): void
    {
        $project = $this->createOwnedProject();
        $this->assertTrue(Str::isUuid($project->id));
        $this->assertSame(64, strlen($project->anonymous_token_hash));
        $this->assertDatabaseHas('projects', ['id' => $project->id]);
        $this->get(route('projects.show', $project))->assertOk()
            ->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertHeader('Referrer-Policy', 'no-referrer');
        $this->withUnencryptedCookie('project_owner', 'invalid');
        $this->get(route('projects.show', $project))->assertNotFound()->assertDontSee('Kitchen floor');
    }

    public function test_project_creation_sets_httponly_samesite_cookie_and_share_creation_is_throttled(): void
    {
        $response = $this->postJson('/projects/', ['name' => 'Kitchen floor', 'unit_system' => 'imperial'])->assertCreated();
        $ownerCookie = collect($response->headers->getCookies())->first(fn ($candidate) => $candidate->getName() === 'project_owner');
        $this->assertNotNull($ownerCookie);
        $this->assertTrue($ownerCookie->isHttpOnly());
        $this->assertSame('lax', strtolower((string) $ownerCookie->getSameSite()));
        $this->withUnencryptedCookie('project_owner', $ownerCookie->getValue());
        $this->withCredentials();
        $project = Project::findOrFail($response->json('projectId'));
        $this->postJson('/projects/', ['name' => 'Second', 'unit_system' => 'metric'])->assertCreated();
        $created = [];
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $created[] = $this->postJson(route('projects.shares.store', $project), [])->assertCreated()->json('shareId');
        }
        $this->assertCount(5, array_unique($created));
        $this->postJson(route('projects.shares.store', $project), [])->assertStatus(429);
    }

    public function test_add_is_idempotent_and_recalculation_requires_confirmation_and_retains_history(): void
    {
        $project = $this->createOwnedProject();
        $calculator = Calculator::where('key', 'flooring_box')->sole();
        $payload = ['calculator_key' => $calculator->key, 'name' => 'Flooring', 'request_id' => (string) Str::uuid(), 'snapshot' => $this->validSnapshot($calculator)];
        $first = $this->postJson(route('projects.items.store', $project), $payload)->assertCreated();
        $this->postJson(route('projects.items.store', $project), $payload)->assertCreated()->assertJsonPath('itemId', $first->json('itemId'));
        $this->assertDatabaseCount('project_items', 1);
        $this->assertDatabaseCount('project_item_snapshots', 1);
        $item = $project->items()->firstOrFail();
        $originalId = $item->current_snapshot_id;
        $this->get(route('projects.items.snapshot', [$project, $item]))->assertOk()->assertJsonPath('currentSnapshotId', $originalId);
        $this->get(route('projects.items.edit', [$project, $item]))->assertOk()->assertSee('data-project-edit-snapshot-url', false);
        $candidate = $this->validSnapshot($calculator);
        $candidate['result']['metrics'][0]['value'] = 7;
        $this->assertSame($originalId, $item->fresh()->current_snapshot_id);
        $this->postJson(route('projects.items.confirm', [$project, $item]), [
            'previous_snapshot_id' => $originalId, 'request_id' => (string) Str::uuid(), 'confirmation' => 'replace_snapshot', 'snapshot' => $candidate,
        ])->assertOk();
        $this->assertNotSame($originalId, $item->fresh()->current_snapshot_id);
        $this->assertDatabaseCount('project_item_snapshots', 2);
        $this->assertDatabaseHas('project_item_snapshots', ['id' => $originalId]);
    }

    public function test_snapshot_validation_rejects_unknown_fields_versions_and_nonfinite_values(): void
    {
        $project = $this->createOwnedProject();
        $calculator = Calculator::where('key', 'flooring_box')->sole();
        $payload = $this->validSnapshot($calculator);
        $payload['schemaVersion'] = '9.0.0';
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Bad', 'request_id' => (string) Str::uuid(), 'snapshot' => $payload])->assertUnprocessable();
        $payload = $this->validSnapshot($calculator);
        $payload['rawInput']['unknown_extra'] = 'bad';
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Bad', 'request_id' => (string) Str::uuid(), 'snapshot' => $payload])->assertUnprocessable();
        $payload = $this->validSnapshot($calculator);
        $payload['result']['metrics'][0]['value'] = INF;
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Bad', 'request_id' => (string) Str::uuid(), 'snapshot' => $payload])->assertUnprocessable();
        $this->assertDatabaseCount('project_item_snapshots', 0);
        $payload = $this->validSnapshot($calculator);
        $payload['normalizedInput']['unsafe'] = INF;
        $this->expectException(ValidationException::class);
        app(ProjectSnapshotValidator::class)->validateNew($calculator, $payload);
    }

    public function test_snapshot_model_blocks_updates_and_integrity_detects_tampering(): void
    {
        $project = $this->createOwnedProject();
        $calculator = Calculator::where('key', 'flooring_box')->sole();
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Floor', 'request_id' => (string) Str::uuid(), 'snapshot' => $this->validSnapshot($calculator)])->assertCreated();
        $snapshot = ProjectItemSnapshot::firstOrFail();
        $this->assertSame(JsonDataComparator::digest($snapshot->payload_json), $snapshot->payload_sha256);
        $this->expectException(LogicException::class);
        $snapshot->forceFill(['payload_sha256' => str_repeat('0', 64)])->save();
    }

    public function test_reorder_rejects_missing_duplicate_and_foreign_items(): void
    {
        $project = $this->createOwnedProject();
        $calculator = Calculator::where('key', 'flooring_box')->sole();
        $first = $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'First', 'request_id' => (string) Str::uuid(), 'snapshot' => $this->validSnapshot($calculator)])->json('itemId');
        $second = $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Second', 'request_id' => (string) Str::uuid(), 'snapshot' => $this->validSnapshot($calculator)])->json('itemId');
        $this->postJson(route('projects.items.reorder', $project), ['item_ids' => [$first]])->assertUnprocessable();
        $this->postJson(route('projects.items.reorder', $project), ['item_ids' => [$first, $first]])->assertUnprocessable();
        $this->postJson(route('projects.items.reorder', $project), ['item_ids' => [$second, $first]])->assertOk();
        $this->assertSame($second, $project->items()->firstOrFail()->id);
    }

    public function test_share_is_hash_only_read_only_and_revocation_invalidates_session(): void
    {
        $project = $this->createOwnedProject();
        $response = $this->postJson(route('projects.shares.store', $project), [])->assertCreated();
        $id = $response->json('shareId');
        $url = $response->json('url');
        $secret = explode('#', $url)[1];
        $this->assertSame(64, strlen($secret));
        $this->assertDatabaseHas('project_shares', ['id' => $id, 'token_hash' => hash('sha256', $secret)]);
        $this->assertDatabaseMissing('project_shares', ['token_hash' => $secret]);
        $this->get(route('shares.bootstrap', $id))->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertDontSee($secret);
        $this->postJson(route('shares.exchange', $id), ['secret' => $secret])->assertOk();
        $this->get(route('shares.view', $id))->assertOk()->assertDontSee('Delete project');
        $this->postJson(route('shares.view', $id), [])->assertMethodNotAllowed();
        $this->deleteJson(route('projects.shares.destroy', [$project, $id]), ['confirmation' => 'revoke_share'])->assertOk();
        $this->get(route('shares.view', $id))->assertNotFound();
        $this->postJson(route('shares.exchange', $id), ['secret' => $secret])->assertNotFound();
    }

    public function test_shopping_snapshot_persists_provenance_and_rejects_nonfinite_or_foreign_sources(): void
    {
        $project = $this->createOwnedProject();
        $calculator = Calculator::where('key', 'flooring_box')->sole();
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Floor', 'request_id' => (string) Str::uuid(), 'snapshot' => $this->validSnapshot($calculator)])->assertCreated();
        $shopping = $this->validShopping($project);
        $this->postJson(route('projects.shopping.store', $project), ['shopping' => $shopping])->assertOk()->assertJsonPath('version', 1);
        $this->assertDatabaseCount('project_shopping_snapshots', 1);
        $this->assertDatabaseCount('project_shopping_lines', 1);
        $this->assertSame($shopping['lines'][0]['sourceSnapshotIds'], $project->shoppingSnapshots()->firstOrFail()->lines()->firstOrFail()->source_snapshot_ids_json);
        $this->postJson(route('projects.shopping.store', $project), ['shopping' => $shopping])->assertOk()->assertJsonPath('version', 1);
        $foreign = $shopping;
        $foreign['lines'][0]['sourceSnapshotIds'] = [(string) Str::uuid()];
        $this->postJson(route('projects.shopping.store', $project), ['shopping' => $foreign])->assertUnprocessable();
        $nonfinite = $shopping;
        $nonfinite['lines'][0]['requiredQuantity'] = INF;
        $this->expectException(ValidationException::class);
        app(ProjectEstimatorService::class)->saveShopping($project, $nonfinite);
    }

    public function test_cross_owner_access_is_404_and_print_has_no_mutation_or_secret(): void
    {
        $project = $this->createOwnedProject();
        $calculator = Calculator::where('key', 'flooring_box')->sole();
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Floor', 'request_id' => (string) Str::uuid(), 'snapshot' => $this->validSnapshot($calculator)])->assertCreated();
        $print = $this->get(route('projects.print', $project))->assertOk()->assertHeader('Cache-Control', 'no-store, private');
        $print->assertSee('Floor')->assertSee('coverage_package_v1')->assertDontSee('Delete project')->assertDontSee('name="_token"', false);
        $this->withUnencryptedCookie('project_owner', str_repeat('f', 64));
        $this->get(route('projects.show', $project))->assertNotFound()->assertDontSee('Kitchen floor');
        $this->get(route('projects.print', $project))->assertNotFound()->assertDontSee('Kitchen floor');
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key])->assertNotFound();
    }

    public function test_manifest_mismatch_deep_snapshot_and_explicit_removal_are_guarded(): void
    {
        $project = $this->createOwnedProject();
        $calculator = Calculator::where('key', 'flooring_box')->sole();
        $snapshot = $this->validSnapshot($calculator);
        $snapshot['manifest']['digest'] = str_repeat('f', 64);
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Wrong', 'request_id' => (string) Str::uuid(), 'snapshot' => $snapshot])->assertUnprocessable();
        $snapshot = $this->validSnapshot($calculator);
        $nested = 1;
        for ($depth = 0; $depth < 11; $depth++) {
            $nested = ['a' => $nested];
        }
        $snapshot['normalizedInput'] = $nested;
        $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Deep', 'request_id' => (string) Str::uuid(), 'snapshot' => $snapshot])->assertUnprocessable();
        $created = $this->postJson(route('projects.items.store', $project), ['calculator_key' => $calculator->key, 'name' => 'Floor', 'request_id' => (string) Str::uuid(), 'snapshot' => $this->validSnapshot($calculator)])->assertCreated();
        $item = $project->items()->findOrFail($created->json('itemId'));
        $this->delete(route('projects.items.destroy', [$project, $item]), ['confirmation' => 'wrong'])->assertSessionHasErrors();
        $this->assertDatabaseHas('project_items', ['id' => $item->id, 'removed_at' => null]);
        $this->delete(route('projects.items.destroy', [$project, $item]), ['confirmation' => 'Floor'])->assertRedirect();
        $this->assertDatabaseCount('project_item_snapshots', 1);
        $this->assertNotNull($item->fresh()->removed_at);
    }

    public function test_project_delete_requires_exact_name_and_share_never_grants_owner_mutation(): void
    {
        $project = $this->createOwnedProject();
        $share = $this->postJson(route('projects.shares.store', $project), [])->assertCreated();
        $this->postJson(route('shares.exchange', $share->json('shareId')), ['secret' => explode('#', $share->json('url'))[1]])->assertOk();
        $this->delete(route('projects.destroy', $project), ['confirmation' => 'wrong'])->assertSessionHasErrors();
        $this->assertDatabaseHas('projects', ['id' => $project->id]);
        $this->withUnencryptedCookie('project_owner', str_repeat('e', 64));
        $this->get(route('shares.view', $share->json('shareId')))->assertOk()->assertDontSee('Rename project');
        $this->patch(route('projects.update', $project), ['name' => 'stolen'])->assertNotFound();
        $this->withUnencryptedCookie('project_owner', str_repeat('e', 64));
        $this->delete(route('projects.destroy', $project), ['confirmation' => 'Kitchen floor'])->assertNotFound();
    }
}
