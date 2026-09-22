<?php

namespace Tests\Feature;

use App\Models\Calculator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class CmsSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_stage_six_schema_contains_all_required_entities_and_seeded_public_prototypes(): void
    {
        foreach ([
            'calculator_categories', 'calculators', 'guides', 'internal_links', 'redirects', 'materials',
            'material_packages', 'sources', 'calculator_rule_sets', 'audit_logs',
        ] as $table) {
            $this->assertTrue(Schema::hasTable($table), "Missing {$table}");
        }

        $this->assertDatabaseCount('calculators', 4);
        $this->assertDatabaseCount('calculator_categories', 4);
        $this->assertDatabaseCount('materials', 5);
        $this->assertDatabaseCount('calculator_rule_sets', 4);
        $this->assertSame(4, Calculator::query()->published()->count());
        $this->assertDatabaseMissing('users', ['can_access_admin' => true]);
    }
}
