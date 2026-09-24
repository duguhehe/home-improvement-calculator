<?php

namespace App\Console\Commands;

use App\Services\Seo\SeoLaunchService;
use Illuminate\Console\Command;

class ValidateSeo extends Command
{
    protected $signature = 'seo:validate {--json : Emit the validation report as JSON}';

    protected $description = 'Validate the launch index, canonicals, metadata, links, redirects, structured data, and sitemap inputs';

    public function handle(SeoLaunchService $seo): int
    {
        $report = $seo->validate();
        if ($this->option('json')) {
            $this->line(json_encode($report, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
        }
        if (! $report['valid']) {
            foreach ($report['issues'] as $issue) {
                $this->error($issue);
            }

            return self::FAILURE;
        }

        $this->info(sprintf(
            'SEO launch valid: %d URLs (%d calculators, %d hubs, %d guides), %d links, %d structured-data documents.',
            $report['urls'], $report['calculators'], $report['hubs'], $report['guides'], $report['links'], $report['structured_data'],
        ));

        return self::SUCCESS;
    }
}
