<?php

namespace Tests\Feature;

use App\Models\Calculator;
use App\Models\InternalLink;
use App\Models\Source;
use Database\Seeders\StageEightCalculatorSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StageEightCalculatorCatalogTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, string> */
    private const ROUTES = [
        'fence_post_concrete' => '/fence/fence-post-concrete-calculator/',
        'fence_post_spacing' => '/fence/fence-post-spacing-calculator/',
        'fence_picket_spacing' => '/fence/fence-picket-spacing-calculator/',
        'privacy_fence' => '/fence/privacy-fence-calculator/',
        'deck_screw' => '/deck/deck-screw-calculator/',
        'deck_joist' => '/deck/deck-joist-calculator/',
        'deck_footing' => '/deck/deck-footing-calculator/',
        'drywall_screw' => '/drywall/drywall-screw-calculator/',
        'drywall_mud' => '/drywall/drywall-mud-calculator/',
        'drywall_tape' => '/drywall/drywall-tape-calculator/',
        'ceiling_drywall' => '/drywall/ceiling-drywall-calculator/',
        'flooring_box' => '/flooring/flooring-box-calculator/',
        'flooring_waste' => '/flooring/flooring-waste-calculator/',
        'underlayment' => '/flooring/underlayment-calculator/',
        'tile_grout' => '/tile/tile-grout-calculator/',
        'tile_box' => '/tile/tile-box-calculator/',
        'paver_base' => '/pavers/paver-base-calculator/',
        'paver_sand' => '/pavers/paver-sand-calculator/',
        'insulation_bags' => '/insulation/insulation-bags-calculator/',
        'gravel_driveway' => '/driveway/gravel-driveway-calculator/',
    ];

    public function test_locked_catalog_has_exactly_twenty_published_unique_calculators(): void
    {
        $expected = array_keys(self::ROUTES);
        $actual = Calculator::query()->published()->pluck('key')->all();
        sort($expected);
        sort($actual);
        $this->assertSame($expected, $actual);
        $this->assertSame(20, Calculator::query()->published()->count());
        $this->assertSame(20, Calculator::query()->distinct()->count('path'));
        foreach (self::ROUTES as $key => $path) {
            $this->assertDatabaseHas('calculators', [
                'key' => $key, 'path' => $path, 'status' => 'published', 'indexing_status' => 'index',
            ]);
        }
    }

    public function test_all_twenty_routes_render_unique_canonical_ssr_sources_and_project_mounts(): void
    {
        foreach (self::ROUTES as $key => $path) {
            $response = $this->get($path)->assertOk();
            $response->assertSee('data-calculator-key="'.$key.'"', false)
                ->assertSee('<link rel="canonical" href="'.rtrim(config('app.url'), '/').$path.'">', false)
                ->assertSee('Code-owned calculation engine')
                ->assertSee('Required sources')
                ->assertSee('Related calculators')
                ->assertSee('data-project-choices-url', false)
                ->assertDontSee('universal code compliant')
                ->assertDontSee('engineer approved');
        }
    }

    public function test_stage_nine_sitemap_retains_all_twenty_public_calculator_urls(): void
    {
        $response = $this->get('/sitemap.xml')->assertOk();
        foreach (self::ROUTES as $path) {
            $response->assertSee(rtrim(config('app.url'), '/').$path);
        }
        $this->assertSame(31, substr_count($response->getContent(), '<url>'));
        foreach (['/admin/', '/projects/', '/shares/', '/__dev/', '/health'] as $privatePath) {
            $response->assertDontSee($privatePath);
        }
    }

    public function test_stage_eight_sources_versions_materials_and_related_links_are_complete(): void
    {
        $new = Calculator::query()->where('seed_version', 'stage8-1.0.0')->with(['sources', 'materials', 'internalLinks.target'])->get();
        $this->assertCount(16, $new);
        foreach ($new as $calculator) {
            $this->assertCount(1, $calculator->sources);
            $this->assertNotSame('', trim($calculator->sources->sole()->publisher));
            $this->assertNotSame('', trim($calculator->sources->sole()->citation));
            $this->assertNotSame('', trim($calculator->sources->sole()->version));
            $this->assertGreaterThanOrEqual(1, $calculator->materials->count());
            $stageEightLinks = $calculator->internalLinks->where('relationship', 'related');
            $this->assertGreaterThanOrEqual(1, $stageEightLinks->count());
            $this->assertTrue($stageEightLinks->every(fn (InternalLink $link) => $link->target instanceof Calculator && $link->target->status === 'published'));
        }
    }

    public function test_stage_eight_seed_is_idempotent_and_preserves_editorial_changes(): void
    {
        $this->seed(StageEightCalculatorSeeder::class);
        $this->assertSame(20, Calculator::query()->count());
        $calculator = Calculator::query()->where('key', 'tile_box')->sole();
        $calculator->forceFill(['title' => 'Editorially reviewed tile title'])->save();
        $this->seed(StageEightCalculatorSeeder::class);
        $this->assertSame('Editorially reviewed tile title', $calculator->fresh()->title);
        $this->assertSame(20, Calculator::query()->count());
    }

    public function test_stage_eight_source_version_conflict_fails_closed(): void
    {
        Source::query()->where('publisher', 'Federal Highway Administration')->sole()->update(['version' => 'tampered']);
        $this->expectException(\LogicException::class);
        $this->seed(StageEightCalculatorSeeder::class);
    }
}
