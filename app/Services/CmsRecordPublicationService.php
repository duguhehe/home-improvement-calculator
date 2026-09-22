<?php

namespace App\Services;

use App\Models\CalculatorCategory;
use App\Models\CalculatorRuleSet;
use App\Models\Guide;
use App\Models\Material;
use App\Models\MaterialPackage;
use App\Models\Source;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CmsRecordPublicationService
{
    public function __construct(
        private readonly CalculatorManifestService $manifest,
        private readonly StructuredContentService $content,
        private readonly AuditLogger $audit,
    ) {}

    /** @return list<string> */
    public function validationErrors(Model $model): array
    {
        $errors = [];
        if ($model instanceof CalculatorCategory || $model instanceof Guide) {
            $errors = [...$errors, ...$this->content->validate($model->content_json ?? [])];
        }
        if ($model instanceof Guide) {
            if ($model->category !== null && ! $model->category()->published()->exists()) {
                $errors[] = 'A guide category must be published.';
            }
            if (preg_match('#^/[a-z0-9-]+(?:/[a-z0-9-]+)*/$#', $model->path) !== 1) {
                $errors[] = 'Guide path must be a lowercase trailing-slash path.';
            }
        }
        if ($model instanceof Source) {
            if (! $model->is_active) {
                $errors[] = 'A published source must be active.';
            }
            if ($model->source_url !== null && ! str_starts_with($model->source_url, 'https://')) {
                $errors[] = 'Published external sources must use HTTPS.';
            }
            if (trim($model->publisher) === '' || trim($model->citation) === '' || trim($model->version) === '') {
                $errors[] = 'Publisher, citation, and version are required.';
            }
        }
        if ($model instanceof CalculatorRuleSet) {
            $manifestRule = $this->manifest->rule($model->key, $model->version);
            if ($manifestRule === null || $model->schema_version !== ($manifestRule['schemaVersion'] ?? null) || ! JsonDataComparator::same($model->rules_json, $manifestRule['data'] ?? null)) {
                $errors[] = 'Rule key, version, schema, and data must exactly match the code-owned manifest.';
            }
            if (! $model->source()->published()->where('is_active', true)->exists()) {
                $errors[] = 'A rule requires an active published source.';
            }
        }
        if ($model instanceof Material) {
            if (! $model->is_active) {
                $errors[] = 'A published material must be active.';
            }
            if ($model->default_density_kg_m3 !== null && ! $model->source()->published()->where('is_active', true)->exists()) {
                $errors[] = 'A default density requires an active published source.';
            }
        }
        if ($model instanceof MaterialPackage) {
            if (! $model->is_active) {
                $errors[] = 'A published package must be active.';
            }
            if (! $model->material()->where('status', 'published')->where('is_active', true)->exists()) {
                $errors[] = 'A package requires an active published material.';
            }
            if (! $model->source()->published()->where('is_active', true)->exists()) {
                $errors[] = 'Published package quantities and prices require an active published source.';
            }
            if (($model->default_price_minor === null) !== ($model->currency === null)) {
                $errors[] = 'Package price and currency must be provided together.';
            }
        }

        return array_values(array_unique($errors));
    }

    public function transition(Model $model, User $actor, string $transition): Model
    {
        if (! in_array($transition, ['publish', 'unpublish', 'archive'], true)) {
            abort(404);
        }

        return DB::transaction(function () use ($model, $actor, $transition) {
            $locked = $model->newQuery()->lockForUpdate()->findOrFail($model->getKey());
            if ($transition === 'publish') {
                $errors = $this->validationErrors($locked);
                if ($errors !== []) {
                    throw ValidationException::withMessages(['publication' => $errors]);
                }
            }
            $before = $locked->attributesToArray();
            $status = match ($transition) {
                'publish' => 'published',
                'archive' => 'archived',
                default => 'draft',
            };
            $changes = ['status' => $status];
            if ($locked->isFillable('indexing_status')) {
                $changes['indexing_status'] = $transition === 'publish' ? 'index' : 'noindex';
            }
            if ($locked->isFillable('published_at')) {
                $changes['published_at'] = $transition === 'publish' ? now() : null;
            }
            if ($locked->isFillable('published_by')) {
                $changes['published_by'] = $transition === 'publish' ? $actor->getKey() : null;
            }
            if ($locked->isFillable('updated_by')) {
                $changes['updated_by'] = $actor->getKey();
            }
            $locked->forceFill($changes)->save();
            $this->audit->record($actor, $transition, $locked, $before, $locked->attributesToArray());

            return $locked;
        }, 3);
    }
}
