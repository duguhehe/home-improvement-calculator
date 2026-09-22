<?php

namespace App\Services;

use App\Models\Calculator;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class CalculatorPublicationService
{
    public function __construct(
        private readonly CalculatorManifestService $manifest,
        private readonly StructuredContentService $structuredContent,
        private readonly AuditLogger $audit,
    ) {}

    /** @return list<string> */
    public function validationErrors(Calculator $calculator): array
    {
        $errors = [];
        try {
            $definition = $this->manifest->definition($calculator->definition_key, $calculator->definition_version);
        } catch (RuntimeException $exception) {
            return [$exception->getMessage()];
        }
        if ($definition === null) {
            $errors[] = 'The referenced calculator definition is missing from the code-owned manifest.';
        } else {
            $formula = $definition['formula'] ?? [];
            if (($formula['identifier'] ?? null) !== $calculator->formula_key || ($formula['version'] ?? null) !== $calculator->formula_version) {
                $errors[] = 'The calculator formula key/version does not match its definition.';
            }
            if (($definition['route'] ?? null) !== $calculator->path) {
                $errors[] = 'The public path does not match the code-owned definition route.';
            }
        }
        if ($this->manifest->formula($calculator->formula_key, $calculator->formula_version) === null) {
            $errors[] = 'The referenced formula version is missing from the code-owned manifest.';
        }
        if (! $calculator->category()->published()->exists()) {
            $errors[] = 'A published calculator requires an available published category.';
        }
        if (! $this->validPath($calculator->path)) {
            $errors[] = 'The calculator path must be a lowercase trailing-slash public path outside protected namespaces.';
        }
        if (Calculator::query()->where($calculator->getKeyName(), '!=', $calculator->getKey())->where('path', $calculator->path)->exists()) {
            $errors[] = 'The calculator path conflicts with another calculator.';
        }
        if (trim($calculator->title) === '' || trim($calculator->h1) === '' || trim($calculator->seo_title) === '' || trim($calculator->meta_description) === '') {
            $errors[] = 'Title, H1, SEO title, and meta description are required.';
        }
        $errors = [...$errors, ...$this->structuredContent->validate($calculator->content_json ?? [])];

        $requiredSources = $calculator->sources()->wherePivot('is_required', true)->get();
        if ($requiredSources->isEmpty()) {
            $errors[] = 'At least one required source is needed before publication.';
        }
        foreach ($requiredSources as $source) {
            if ($source->status !== 'published' || ! $source->is_active || trim($source->publisher) === '' || trim($source->citation) === '') {
                $errors[] = "Required source {$source->key} is incomplete or unavailable.";
            }
        }

        $manifestRules = collect($definition['requiredRules'] ?? [])->keyBy(fn (array $rule) => "{$rule['key']}@{$rule['version']}");
        $databaseRules = $calculator->ruleSets()->wherePivot('is_required', true)->get();
        foreach ($manifestRules as $identity => $manifestRuleRef) {
            $databaseRule = $databaseRules->first(fn ($rule) => "{$rule->key}@{$rule->version}" === $identity);
            if ($databaseRule === null) {
                $errors[] = "Required rule {$identity} is missing.";

                continue;
            }
            $manifestRule = $this->manifest->rule($databaseRule->key, $databaseRule->version);
            if (
                $manifestRule === null ||
                $databaseRule->schema_version !== ($manifestRule['schemaVersion'] ?? null) ||
                $databaseRule->status !== 'published' ||
                ! $databaseRule->is_active ||
                ! JsonDataComparator::same($databaseRule->rules_json, $manifestRule['data'] ?? null) ||
                ! $databaseRule->source()->published()->where('is_active', true)->exists()
            ) {
                $errors[] = "Required rule {$identity} is stale, invalid, or unavailable.";
            }
        }
        if ($databaseRules->count() !== $manifestRules->count()) {
            $errors[] = 'Required database rule dependencies do not match the code-owned manifest.';
        }

        foreach ($calculator->internalLinks()->where('is_active', true)->get() as $link) {
            $target = $link->target;
            if ($target === null || (isset($target->status) && $target->status !== 'published')) {
                $errors[] = 'An active internal link points to an unavailable target.';
            }
        }

        return array_values(array_unique($errors));
    }

    public function publish(Calculator $calculator, ?User $actor): Calculator
    {
        return DB::transaction(function () use ($calculator, $actor) {
            $locked = Calculator::query()->lockForUpdate()->findOrFail($calculator->getKey());
            $locked->category()->lockForUpdate()->first();
            $locked->sources()->lockForUpdate()->get();
            $locked->ruleSets()->lockForUpdate()->get();
            $errors = $this->validationErrors($locked);
            if ($errors !== []) {
                throw ValidationException::withMessages(['publication' => $errors]);
            }

            $before = $locked->only(['status', 'indexing_status', 'published_at', 'published_by']);
            $locked->forceFill([
                'status' => 'published',
                'indexing_status' => 'index',
                'published_at' => now(),
                'published_by' => $actor?->getKey(),
                'updated_by' => $actor?->getKey(),
            ])->save();
            $this->audit->record($actor, 'publish', $locked, $before, $locked->only(array_keys($before)));

            return $locked->fresh(['category', 'sources', 'ruleSets']);
        }, 3);
    }

    public function unpublish(Calculator $calculator, User $actor): Calculator
    {
        return $this->transition($calculator, $actor, 'draft', 'unpublish');
    }

    public function archive(Calculator $calculator, User $actor): Calculator
    {
        return $this->transition($calculator, $actor, 'archived', 'archive');
    }

    private function transition(Calculator $calculator, User $actor, string $status, string $action): Calculator
    {
        return DB::transaction(function () use ($calculator, $actor, $status, $action) {
            $locked = Calculator::query()->lockForUpdate()->findOrFail($calculator->getKey());
            $before = $locked->only(['status', 'indexing_status', 'published_at', 'published_by']);
            $locked->forceFill([
                'status' => $status,
                'indexing_status' => 'noindex',
                'published_at' => null,
                'published_by' => null,
                'updated_by' => $actor->getKey(),
            ])->save();
            $this->audit->record($actor, $action, $locked, $before, $locked->only(array_keys($before)));

            return $locked;
        }, 3);
    }

    private function validPath(string $path): bool
    {
        if (preg_match('#^/[a-z0-9-]+(?:/[a-z0-9-]+)*/$#', $path) !== 1) {
            return false;
        }
        foreach (['/admin/', '/__dev/', '/up/', '/health/', '/sitemap'] as $protected) {
            if (str_starts_with($path, $protected)) {
                return false;
            }
        }

        return true;
    }
}
