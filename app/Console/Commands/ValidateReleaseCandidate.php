<?php

namespace App\Console\Commands;

use App\Services\CmsIntegrityService;
use App\Services\Seo\SeoLaunchService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Process;
use RuntimeException;
use Throwable;

final class ValidateReleaseCandidate extends Command
{
    protected $signature = 'release:validate';

    protected $description = 'Validate the Stage 11 release-candidate inventory, evidence, checklist, and immutable launch scope';

    /** @var list<string> */
    private const CALCULATORS = [
        'fence_post_concrete', 'fence_post_spacing', 'fence_picket_spacing', 'privacy_fence',
        'deck_screw', 'deck_joist', 'deck_footing',
        'drywall_screw', 'drywall_mud', 'drywall_tape', 'ceiling_drywall',
        'flooring_box', 'flooring_waste', 'underlayment', 'tile_grout', 'tile_box',
        'paver_base', 'paver_sand', 'insulation_bags', 'gravel_driveway',
    ];

    public function handle(CmsIntegrityService $cms, SeoLaunchService $seo): int
    {
        try {
            $catalog = $this->catalogReport();
            $this->assert(($catalog['definitions'] ?? null) === 21, 'Release catalog must contain 21 definitions.');
            $this->assert(($catalog['formulas'] ?? null) === 5, 'Release catalog must contain 5 formulas.');
            $this->assert(($catalog['rules'] ?? null) === 8, 'Release catalog must contain 8 rules.');
            $this->assert(($catalog['fixtures'] ?? null) === 79, 'Release catalog must contain 79 golden fixtures.');

            $cmsReport = $cms->validatePublishedCatalog();
            $this->assert($cmsReport['valid'] && $cmsReport['published'] === 20, 'CMS must contain exactly 20 valid published calculators.');
            $seoReport = $seo->validate();
            $this->assert($seoReport['valid'] && $seoReport['urls'] === 31, 'SEO launch validation must contain exactly 31 valid URLs.');

            $routes = collect(app('router')->getRoutes()->getRoutes())
                ->filter(fn ($route): bool => str_starts_with((string) $route->getName(), 'calculators.'));
            $this->assert($routes->count() === 20, 'Release routes must expose exactly 20 calculators.');

            $checklist = $this->read('docs/release/stage-11-release-checklist.md');
            $browser = $this->read('docs/evidence/stage-11-browser-evidence.md');
            $spotCheck = $this->read('docs/evidence/stage-11-formula-spot-check.md');
            $rollback = $this->read('docs/release/stage-11-rollback-plan.md');
            foreach (['Application', 'Database', 'Security', 'Accessibility', 'SEO', 'Performance', 'Operations', 'Known limitations'] as $heading) {
                $this->assert(str_contains($checklist, "## {$heading}"), "Release checklist section is missing: {$heading}");
            }
            $this->assert(str_contains($checklist, 'Release decision: PASS'), 'Release checklist is not in PASS state.');
            $this->assert(str_contains($browser, 'Browser evidence status: PASS'), 'Browser evidence is not in PASS state.');
            $this->assert(str_contains($rollback, 'Recovery rehearsal: PASS'), 'Recovery rehearsal is not in PASS state.');
            foreach (self::CALCULATORS as $calculator) {
                $this->assert(str_contains($spotCheck, "`{$calculator}`"), "Formula spot-check evidence is missing {$calculator}.");
            }
        } catch (Throwable $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info(sprintf(
            'Release candidate validation passed: %d calculators, %d definitions, %d formulas, %d rules, %d fixtures, and %d SEO URLs; checklist, browser, formula, and recovery evidence are complete.',
            $cmsReport['published'],
            $catalog['definitions'],
            $catalog['formulas'],
            $catalog['rules'],
            $catalog['fixtures'],
            $seoReport['urls'],
        ));

        return self::SUCCESS;
    }

    /** @return array<string, mixed> */
    private function catalogReport(): array
    {
        $result = Process::path(base_path())->timeout(60)->run(['node', 'resources/js/calculator/validate-cli.ts', '--json']);
        $report = json_decode(trim($result->output()), true);
        if (! $result->successful() || ! is_array($report) || ($report['valid'] ?? false) !== true) {
            throw new RuntimeException('Calculator validation failed during release validation.');
        }

        return $report;
    }

    private function read(string $path): string
    {
        $contents = file_get_contents(base_path($path));
        if (! is_string($contents)) {
            throw new RuntimeException("Required release artifact is missing: {$path}");
        }

        return $contents;
    }

    private function assert(bool $condition, string $message): void
    {
        if (! $condition) {
            throw new RuntimeException($message);
        }
    }
}
