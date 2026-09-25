<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use RuntimeException;
use Throwable;

final class ValidateAccessibility extends Command
{
    protected $signature = 'accessibility:validate';

    protected $description = 'Validate release accessibility landmarks, focus, errors, consent controls, live regions, and static markup rules';

    public function handle(): int
    {
        try {
            $layouts = [
                'resources/views/layouts/app.blade.php' => ['lang=', 'skip-link', 'id="main-content"', 'tabindex="-1"'],
                'resources/views/layouts/admin.blade.php' => ['lang="en"', 'skip-link', 'id="admin-main"', 'data-error-summary'],
            ];
            foreach ($layouts as $path => $requirements) {
                $contents = $this->read($path);
                foreach ($requirements as $requirement) {
                    $this->assert(str_contains($contents, $requirement), "Accessibility requirement {$requirement} is missing from {$path}.");
                }
            }

            $css = $this->read('resources/css/app.css');
            $this->assert(str_contains($css, ':focus-visible'), 'Visible focus styling is missing.');
            $this->assert(str_contains($css, '@media (prefers-reduced-motion: reduce)'), 'Reduced-motion handling is missing.');
            $this->assert(! preg_match('/outline\s*:\s*(?:0|none)/i', $css), 'Focus outlines must not be globally suppressed.');

            $consent = $this->read('resources/views/components/monetization/consent.blade.php');
            foreach (['role="region"', 'aria-labelledby="consent-title"', 'aria-describedby="consent-description"', 'aria-controls="privacy-choices-panel"', 'aria-expanded="false"'] as $requirement) {
                $this->assert(str_contains($consent, $requirement), "Consent accessibility requirement is missing: {$requirement}");
            }

            $project = $this->read('resources/views/projects/show.blade.php');
            $this->assert(str_contains($project, 'role="status" aria-live="polite"'), 'Project status updates require a polite live region.');
            $this->assert(str_contains($project, 'role="alert"') && str_contains($project, 'data-error-summary'), 'Project errors require a focusable alert summary.');

            $calculatorUi = $this->read('resources/js/calculator/ui/calculator-dom.ts').$this->read('resources/js/calculator/ui/result-dom.ts');
            foreach (['aria-invalid', 'aria-describedby', 'summary.focus()'] as $marker) {
                $this->assert(str_contains($calculatorUi, $marker), "Calculator UI accessibility marker is missing: {$marker}");
            }

            $calculatorPages = implode('', array_map(fn (string $path): string => $this->read($path), [
                'resources/js/calculator/pages/drywall-screw.ts',
                'resources/js/calculator/pages/fence-post-spacing.ts',
                'resources/js/calculator/pages/flooring-box.ts',
                'resources/js/calculator/pages/paver-base.ts',
                'resources/js/calculator/pages/stage-8-generic.ts',
            ]));
            $this->assert(str_contains($calculatorPages, "setAttribute('aria-live', 'polite')"), 'Calculator result adapters require a polite live region.');
            $this->assert(str_contains($calculatorPages, "setAttribute('role', 'alert')"), 'Calculator error adapters require an alert role.');

            $views = $this->bladeSources();
            foreach ($views as $path => $source) {
                $this->assert(! preg_match('/tabindex\s*=\s*["\'][1-9]/i', $source), "Positive tabindex found in {$path}.");
                $this->assert(! preg_match('/\sstyle\s*=/i', $source), "Inline style incompatible with the release CSP found in {$path}.");
                $this->assert(! preg_match('/\son[a-z]+\s*=/i', $source), "Inline event handler found in {$path}.");
                if (preg_match_all('/<img\b[^>]*>/i', $source, $images) > 0) {
                    foreach ($images[0] as $image) {
                        $this->assert(preg_match('/\balt\s*=/i', $image) === 1, "Image without alt text found in {$path}.");
                    }
                }
            }
        } catch (Throwable $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info(sprintf(
            'Accessibility validation passed: %d Blade views checked for landmarks, focus, errors, live regions, consent semantics, inline handlers, positive tabindex, and image alternatives.',
            count($views),
        ));

        return self::SUCCESS;
    }

    /** @return array<string, string> */
    private function bladeSources(): array
    {
        $sources = [];
        $root = resource_path('views');
        $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));
        foreach ($iterator as $file) {
            if ($file->isFile() && str_ends_with($file->getFilename(), '.blade.php')) {
                $relative = str_replace('\\', '/', substr($file->getPathname(), strlen(base_path()) + 1));
                $sources[$relative] = (string) file_get_contents($file->getPathname());
            }
        }

        return $sources;
    }

    private function read(string $path): string
    {
        $contents = file_get_contents(base_path($path));
        if (! is_string($contents)) {
            throw new RuntimeException("Unable to read {$path}.");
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
