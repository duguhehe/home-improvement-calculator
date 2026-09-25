<?php

namespace Tests\Feature;

use App\Models\Calculator;
use App\Models\CalculatorCategory;
use App\Models\Guide;
use App\Models\InternalLink;
use App\Models\User;
use App\Services\RedirectService;
use App\Services\Seo\SeoLaunchService;
use Database\Seeders\StageNineSeoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class StageNineSeoLaunchTest extends TestCase
{
    use RefreshDatabase;

    public function test_launch_catalog_is_exactly_thirty_one_indexable_urls(): void
    {
        $entries = app(SeoLaunchService::class)->indexableEntries();

        $this->assertCount(31, $entries);
        $this->assertSame(20, $entries->where('type', 'calculator')->count());
        $this->assertSame(5, $entries->where('type', 'hub')->count());
        $this->assertSame(5, $entries->where('type', 'guide')->count());
        $this->assertSame(1, $entries->where('type', 'home')->count());
        $this->assertSame(5, CalculatorCategory::query()->published()->count());
        $this->assertSame(3, CalculatorCategory::query()->where('status', 'archived')->count());
        $this->assertSame(5, Guide::query()->published()->where('indexing_status', 'index')->count());
        $this->assertSame(31, $entries->pluck('path')->unique()->count());
    }

    public function test_every_launch_page_has_unique_metadata_canonical_h1_and_valid_structured_data(): void
    {
        $entries = app(SeoLaunchService::class)->indexableEntries();
        $titles = [];
        $canonicals = [];

        foreach ($entries as $entry) {
            $response = $this->get($entry['path'])->assertOk();
            $html = $response->getContent();
            $this->assertSame(1, preg_match_all('/<title>[^<]+<\/title>/', $html), $entry['path']);
            $this->assertSame(1, preg_match_all('/<meta name="description" content="[^"]+">/', $html), $entry['path']);
            $this->assertSame(1, preg_match_all('/<h1(?:\s[^>]*)?>/i', $html), $entry['path']);
            $this->assertSame(1, preg_match_all('/<link rel="canonical" href="([^"]+)">/', $html, $canonical), $entry['path']);
            $this->assertSame(1, preg_match_all('/<meta property="og:url" content="[^"]+">/', $html), $entry['path']);
            $this->assertStringContainsString('<meta name="twitter:card" content="summary">', $html);
            $this->assertSame(1, preg_match_all('#<script type="application/ld\+json" nonce="[^"]+">(.*?)</script>#s', $html, $json), $entry['path']);
            $document = json_decode(html_entity_decode($json[1][0], ENT_QUOTES | ENT_HTML5), true, flags: JSON_THROW_ON_ERROR);
            $this->assertSame('https://schema.org', $document['@context']);
            $this->assertNotEmpty($document['@graph']);
            preg_match('/<title>([^<]+)<\/title>/', $html, $title);
            $titles[] = $title[1];
            $canonicals[] = $canonical[1][0];
        }

        $this->assertCount(31, array_unique($titles));
        $this->assertCount(31, array_unique($canonicals));
    }

    public function test_sitemap_and_robots_expose_only_the_intended_launch_surface(): void
    {
        $entries = app(SeoLaunchService::class)->indexableEntries();
        $sitemap = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8');
        $this->assertSame(31, substr_count($sitemap->getContent(), '<url>'));
        foreach ($entries as $entry) {
            $sitemap->assertSee(rtrim(config('app.url'), '/').($entry['path'] === '/' ? '/' : $entry['path']));
        }
        foreach (['/admin/', '/projects/', '/shares/', '/__dev/', '/health', '?result='] as $excluded) {
            $sitemap->assertDontSee($excluded);
        }

        $this->get('/robots.txt')->assertOk()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertSee('User-agent: *')
            ->assertSee('Disallow: /admin/')
            ->assertSee('Disallow: /projects/')
            ->assertSee('Sitemap: '.rtrim(config('app.url'), '/').'/sitemap.xml');
    }

    public function test_internal_crawl_has_no_broken_link_or_orphan_launch_page(): void
    {
        $expected = app(SeoLaunchService::class)->indexableEntries()->pluck('path');
        $linked = collect();
        $checked = collect();

        foreach ($expected as $path) {
            $html = $this->get($path)->assertOk()->getContent();
            preg_match_all('/href="([^"]+)"/', $html, $matches);
            foreach ($matches[1] as $href) {
                $href = html_entity_decode($href, ENT_QUOTES | ENT_HTML5);
                if (! str_starts_with($href, '/') || str_starts_with($href, '//')) {
                    continue;
                }
                $linkPath = parse_url($href, PHP_URL_PATH);
                $linked->push($linkPath);
                if (! $checked->contains($linkPath)) {
                    $this->get($linkPath)->assertSuccessful();
                    $checked->push($linkPath);
                }
            }
        }

        foreach ($expected->reject(fn (string $path) => $path === '/') as $path) {
            $this->assertTrue($linked->contains($path), "Launch page {$path} is orphaned.");
        }
    }

    public function test_calculators_have_parent_related_guide_and_next_step_links(): void
    {
        foreach (Calculator::query()->published()->get() as $calculator) {
            $links = InternalLink::query()->where('source_type', Calculator::class)->where('source_id', $calculator->getKey())->where('is_active', true)->get()->groupBy('relationship');
            $this->assertCount(1, $links->get('parent_hub', collect()), $calculator->key);
            $this->assertGreaterThanOrEqual(2, $links->get('related_calculator', collect())->count(), $calculator->key);
            $this->assertGreaterThanOrEqual(1, $links->get('related_guide', collect())->count(), $calculator->key);
            $this->assertCount(1, $links->get('next_step', collect()), $calculator->key);
        }
    }

    public function test_guides_are_distinct_substantial_and_include_diagrams_and_worked_examples(): void
    {
        $fingerprints = [];
        foreach (Guide::query()->published()->get() as $guide) {
            $blocks = collect($guide->content_json['blocks']);
            $this->assertGreaterThanOrEqual(8, $blocks->count());
            $this->assertCount(1, $blocks->where('type', 'diagram'));
            $this->assertTrue($blocks->contains(fn (array $block) => ($block['heading'] ?? null) === 'Worked example'));
            $fingerprints[] = hash('sha256', json_encode($guide->content_json, JSON_THROW_ON_ERROR));
        }
        $this->assertCount(5, array_unique($fingerprints));
    }

    public function test_stage_nine_seed_is_idempotent_and_preserves_editorial_changes(): void
    {
        $guide = Guide::query()->where('key', 'measure_fence_project')->sole();
        $hub = CalculatorCategory::query()->where('key', 'fence')->sole();
        $guide->forceFill(['title' => 'Editorially reviewed fence measurement title'])->save();
        $hub->forceFill(['summary' => 'Editorially reviewed fence hub summary.'])->save();

        $this->seed(StageNineSeoSeeder::class);

        $this->assertSame('Editorially reviewed fence measurement title', $guide->fresh()->title);
        $this->assertSame('Editorially reviewed fence hub summary.', $hub->fresh()->summary);
        $this->assertSame(5, Guide::query()->count());
        $this->assertSame(8, CalculatorCategory::query()->count());
    }

    public function test_query_states_are_noindex_and_drafts_fail_closed(): void
    {
        $this->get('/fence/fence-post-spacing-calculator/?length=20')
            ->assertOk()
            ->assertSee('<meta name="robots" content="noindex, follow">', false)
            ->assertSee('<link rel="canonical" href="'.rtrim(config('app.url'), '/').'/fence/fence-post-spacing-calculator/">', false);

        $guide = Guide::query()->where('key', 'measure_fence_project')->sole();
        $guide->forceFill(['status' => 'draft', 'indexing_status' => 'noindex', 'published_at' => null])->save();
        $this->get($guide->path)->assertNotFound();
        $this->get('/sitemap.xml')->assertOk()->assertDontSee($guide->path);
        $this->artisan('seo:validate')->expectsOutputToContain('Guide measure_fence_project is not published and indexable.')->assertFailed();
    }

    public function test_redirect_gone_and_not_found_policies_are_explicit(): void
    {
        $actor = User::factory()->adminEditor()->create();
        app(RedirectService::class)->save([
            'source_path' => '/old-fence-estimator',
            'destination_path' => '/fence/',
            'http_status' => 301,
            'is_active' => true,
        ], $actor);
        $this->get('/old-fence-estimator?private=drop')->assertRedirect('/fence/')->assertStatus(301);

        config()->set('seo.gone_paths', ['/retired-stage-nine']);
        $this->get('/retired-stage-nine')->assertStatus(410)->assertHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        $this->get('/never-published-stage-nine')->assertNotFound();
    }

    public function test_redirects_preserve_canonical_destinations_and_reject_indexable_sources(): void
    {
        $actor = User::factory()->adminEditor()->create();
        $redirect = app(RedirectService::class)->save([
            'source_path' => '/legacy-flooring-estimator/',
            'destination_path' => '/flooring-tile',
            'http_status' => 301,
            'is_active' => true,
        ], $actor);

        $this->assertSame('/legacy-flooring-estimator', $redirect->source_path);
        $this->assertSame('/flooring-tile/', $redirect->destination_path);
        $this->get('/legacy-flooring-estimator')->assertRedirect('/flooring-tile/')->assertStatus(301);

        foreach (['/flooring-tile', '/guides/how-to-calculate-flooring-and-tile-waste/', '/tile/tile-box-calculator'] as $source) {
            try {
                app(RedirectService::class)->save([
                    'source_path' => $source,
                    'destination_path' => '/fence/',
                    'http_status' => 301,
                    'is_active' => true,
                ], $actor);
                $this->fail("Indexable source {$source} should be rejected.");
            } catch (ValidationException) {
                $this->assertTrue(true);
            }
        }
    }

    public function test_seo_validator_passes_and_fails_closed_on_metadata_drift(): void
    {
        $this->artisan('seo:validate')
            ->expectsOutputToContain('SEO launch valid: 31 URLs (20 calculators, 5 hubs, 5 guides)')
            ->assertSuccessful();

        Calculator::query()->where('key', 'tile_box')->update(['meta_description' => '']);
        $this->artisan('seo:validate')->expectsOutputToContain('/tile/tile-box-calculator/ is missing description.')->assertFailed();
    }
}
