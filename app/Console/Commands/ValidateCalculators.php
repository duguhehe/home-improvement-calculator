<?php

namespace App\Console\Commands;

use App\Services\CmsIntegrityService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Process;

class ValidateCalculators extends Command
{
    protected $signature = 'calculators:validate {--json : Emit the validation report as JSON}';

    protected $description = 'Validate calculator definitions, formulas, versions, fields, and golden fixtures';

    public function handle(CmsIntegrityService $cms): int
    {
        $result = Process::path(base_path())
            ->timeout(60)
            ->run(['node', 'resources/js/calculator/validate-cli.ts', '--json']);

        $report = json_decode(trim($result->output()), true);

        if (! is_array($report)) {
            $this->error('Calculator validation did not return a readable report.');
            if ($result->errorOutput() !== '') {
                $this->line(trim($result->errorOutput()));
            }

            return self::FAILURE;
        }

        if ($this->option('json')) {
            $this->line(json_encode($report, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
        }

        if (! $result->successful() || ($report['valid'] ?? false) !== true) {
            foreach ($report['issues'] ?? [] as $issue) {
                $this->error(sprintf(
                    '%s [%s]: %s',
                    $issue['code'] ?? 'validation_error',
                    $issue['location'] ?? 'catalog',
                    $issue['message'] ?? 'Calculator validation failed.',
                ));
            }

            return self::FAILURE;
        }

        $this->info(sprintf(
            'Calculator catalog valid: %d definitions, %d formulas, %d rules, %d fixtures.',
            $report['definitions'] ?? 0,
            $report['formulas'] ?? 0,
            $report['rules'] ?? 0,
            $report['fixtures'] ?? 0,
        ));

        $cmsReport = $cms->validatePublishedCatalog();
        if (! $cmsReport['valid']) {
            foreach ($cmsReport['issues'] as $issue) {
                $this->error($issue);
            }

            return self::FAILURE;
        }
        $this->info(sprintf('CMS catalog valid: %d published calculators.', $cmsReport['published']));

        return self::SUCCESS;
    }
}
