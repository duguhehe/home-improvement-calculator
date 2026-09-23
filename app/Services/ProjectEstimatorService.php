<?php

namespace App\Services;

use App\Models\Calculator;
use App\Models\Project;
use App\Models\ProjectItem;
use App\Models\ProjectItemSnapshot;
use App\Models\ProjectShoppingLine;
use App\Models\ProjectShoppingSnapshot;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use JsonException;

final class ProjectEstimatorService
{
    public function __construct(private readonly ProjectSnapshotValidator $validator) {}

    /** @param array<string, mixed> $payload */
    public function addItem(Project $project, Calculator $calculator, string $name, string $requestId, array $payload): ProjectItem
    {
        $this->validator->validateNew($calculator, $payload);

        return DB::transaction(function () use ($project, $calculator, $name, $requestId, $payload): ProjectItem {
            $locked = Project::query()->lockForUpdate()->findOrFail($project->id);
            $existing = $locked->allItems()->where('add_request_id', $requestId)->first();
            if ($existing !== null) {
                return $existing;
            }
            if ($locked->items()->count() >= 50) {
                throw ValidationException::withMessages(['project' => 'A project supports at most 50 active items.']);
            }
            $item = $locked->allItems()->create([
                'id' => (string) Str::uuid(),
                'calculator_id' => $calculator->id,
                'name' => $name,
                'position' => ($locked->items()->max('position') ?? 0) + 1,
                'add_request_id' => $requestId,
            ]);
            $snapshot = $this->appendSnapshot($item, $requestId, $payload);
            $item->forceFill(['current_snapshot_id' => $snapshot->id])->save();
            $this->advanceRevision($locked);

            return $item->refresh();
        });
    }

    /** @param array<string, mixed> $payload */
    public function replaceSnapshot(Project $project, ProjectItem $item, string $previousId, string $requestId, array $payload): ProjectItemSnapshot
    {
        $this->validator->validateNew($item->calculator, $payload);

        return DB::transaction(function () use ($project, $item, $previousId, $requestId, $payload): ProjectItemSnapshot {
            $lockedProject = Project::query()->lockForUpdate()->findOrFail($project->id);
            $lockedItem = ProjectItem::query()->where('project_id', $lockedProject->id)->whereNull('removed_at')->lockForUpdate()->findOrFail($item->id);
            $existing = $lockedItem->snapshots()->where('confirmation_request_id', $requestId)->first();
            if ($existing !== null) {
                return $existing;
            }
            if (! hash_equals((string) $lockedItem->current_snapshot_id, $previousId)) {
                throw ValidationException::withMessages(['snapshot' => 'This item changed. Reload before confirming a replacement.']);
            }
            $snapshot = $this->appendSnapshot($lockedItem, $requestId, $payload);
            $lockedItem->forceFill(['current_snapshot_id' => $snapshot->id])->save();
            $this->advanceRevision($lockedProject);

            return $snapshot;
        });
    }

    public function removeItem(Project $project, ProjectItem $item): void
    {
        DB::transaction(function () use ($project, $item): void {
            $locked = Project::query()->lockForUpdate()->findOrFail($project->id);
            $target = $locked->items()->lockForUpdate()->findOrFail($item->id);
            $target->forceFill(['removed_at' => now()])->save();
            $this->advanceRevision($locked);
        });
    }

    /** @param list<string> $ids */
    public function reorder(Project $project, array $ids): void
    {
        DB::transaction(function () use ($project, $ids): void {
            $locked = Project::query()->lockForUpdate()->findOrFail($project->id);
            $current = $locked->items()->pluck('id')->all();
            if (count($ids) !== count($current) || count(array_unique($ids)) !== count($ids) || array_diff($ids, $current) !== [] || array_diff($current, $ids) !== []) {
                throw ValidationException::withMessages(['item_ids' => 'Reorder must contain every active item exactly once.']);
            }
            foreach ($ids as $position => $id) {
                $locked->items()->whereKey($id)->update(['position' => $position + 1]);
            }
        });
    }

    /** @param array<string, mixed> $payload */
    public function saveShopping(Project $project, array $payload): ProjectShoppingSnapshot
    {
        if (($payload['schemaVersion'] ?? null) !== '1.0.0'
            || ! is_int($payload['sourceRevision'] ?? null)
            || $payload['sourceRevision'] < 0
            || ! is_array($payload['sourceSnapshotIds'] ?? null)
            || ! array_is_list($payload['sourceSnapshotIds'])
            || ! is_array($payload['lines'] ?? null)
            || ! array_is_list($payload['lines'])
            || count($payload['lines']) > 100
            || ! is_array($payload['subtotals'] ?? null)
            || ! array_is_list($payload['subtotals'])
            || ! is_int($payload['unpricedCount'] ?? null)
            || $payload['unpricedCount'] < 0
            || ! is_array($payload['subtotalLabels'] ?? null)
            || ! array_is_list($payload['subtotalLabels'])
            || ! is_string($payload['overallLabel'] ?? null)
            || ! is_array($payload['sourceSelections'] ?? null)
            || array_diff(array_keys($payload), ['schemaVersion', 'sourceRevision', 'sourceSnapshotIds', 'lines', 'subtotals', 'overallEstimate', 'unpricedCount', 'subtotalLabels', 'overallLabel', 'sourceSelections']) !== []
        ) {
            throw ValidationException::withMessages(['shopping' => 'The shopping snapshot contract is invalid.']);
        }
        $this->validateShoppingData($payload);

        return DB::transaction(function () use ($project, $payload): ProjectShoppingSnapshot {
            $locked = Project::query()->lockForUpdate()->findOrFail($project->id);
            if ($payload['sourceRevision'] !== $locked->revision) {
                throw ValidationException::withMessages(['shopping' => 'Project items changed. Refresh the shopping list.']);
            }
            $activeItems = $locked->items()->get(['id', 'current_snapshot_id']);
            $actualIds = $activeItems->pluck('current_snapshot_id')->sort()->values()->all();
            $sentIds = collect($payload['sourceSnapshotIds'])->sort()->values()->all();
            if ($actualIds !== $sentIds) {
                throw ValidationException::withMessages(['shopping' => 'Shopping sources do not match current project items.']);
            }
            $sourceItems = $activeItems->pluck('id', 'current_snapshot_id')->all();
            $seenKeys = [];
            foreach ($payload['lines'] as $line) {
                if (! is_array($line) || ! is_string($line['compatibilityKey'] ?? null)
                    || strlen($line['compatibilityKey']) > 2048 || isset($seenKeys[$line['compatibilityKey']])
                    || ! is_array($line['sourceSnapshotIds'] ?? null)
                    || array_diff($line['sourceSnapshotIds'], $actualIds) !== []
                    || ! is_array($line['sourceItemIds'] ?? null)
                    || collect($line['sourceSnapshotIds'])->map(fn ($id) => $sourceItems[$id] ?? null)->sort()->values()->all() !== collect($line['sourceItemIds'])->sort()->values()->all()
                ) {
                    throw ValidationException::withMessages(['shopping' => 'A shopping line or provenance is invalid.']);
                }
                $seenKeys[$line['compatibilityKey']] = true;
            }
            $latest = $locked->shoppingSnapshots()->orderByDesc('version')->first();
            $digest = JsonDataComparator::digest($payload);
            if ($latest !== null && $latest->source_revision === $locked->revision) {
                if (hash_equals($latest->payload_sha256, $digest)) {
                    return $latest;
                }
                throw ValidationException::withMessages(['shopping' => 'This shopping version already exists.']);
            }
            $shopping = $locked->shoppingSnapshots()->create([
                'id' => (string) Str::uuid(),
                'version' => ($latest?->version ?? 0) + 1,
                'source_revision' => $locked->revision,
                'schema_version' => '1.0.0',
                'source_snapshot_ids_json' => $actualIds,
                'summary_json' => collect($payload)->except(['lines'])->all(),
                'payload_sha256' => $digest,
            ]);
            foreach ($payload['lines'] as $position => $line) {
                ProjectShoppingLine::create([
                    'id' => (string) Str::uuid(),
                    'project_shopping_snapshot_id' => $shopping->id,
                    'compatibility_key' => $line['compatibilityKey'],
                    'line_json' => $line,
                    'source_snapshot_ids_json' => $line['sourceSnapshotIds'],
                    'position' => $position,
                ]);
            }

            return $shopping;
        });
    }

    /** @param array<string, mixed> $payload */
    private function validateShoppingData(array $payload): void
    {
        $nodes = 0;
        $visit = function (mixed $value, int $depth) use (&$visit, &$nodes): void {
            $nodes++;
            if ($depth > 10 || $nodes > 10000 || (is_float($value) && ! is_finite($value))
                || (is_string($value) && (strlen($value) > 4096 || preg_match('/<[^>]*>|\b(?:NaN|Infinity)\b/i', $value)))) {
                throw ValidationException::withMessages(['shopping' => 'Shopping data is too large, unsafe, or non-finite.']);
            }
            if (is_array($value)) {
                foreach ($value as $key => $nested) {
                    if (is_string($key) && (preg_match('/[^a-zA-Z0-9_-]/', $key)
                        || in_array(strtolower($key), ['__proto__', 'constructor', 'prototype', 'token', 'password', 'secret'], true))) {
                        throw ValidationException::withMessages(['shopping' => 'A shopping field is not allowed.']);
                    }
                    $visit($nested, $depth + 1);
                }
            }
        };
        $visit($payload, 0);
        try {
            $encoded = json_encode($payload, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw ValidationException::withMessages(['shopping' => 'Shopping data is not valid JSON.']);
        }
        if (strlen($encoded) > 131072) {
            throw ValidationException::withMessages(['shopping' => 'Shopping data exceeds the size limit.']);
        }

        foreach ($payload['sourceSnapshotIds'] as $id) {
            if (! is_string($id) || ! Str::isUuid($id)) {
                throw ValidationException::withMessages(['shopping' => 'A source snapshot identifier is invalid.']);
            }
        }
        foreach ($payload['lines'] as $line) {
            if (! is_array($line)
                || ! is_string($line['materialKey'] ?? null)
                || ! is_string($line['label'] ?? null)
                || ! is_string($line['unit'] ?? null)
                || ! $this->safeQuantity($line['requiredQuantity'] ?? null)
                || ! $this->safeQuantity($line['purchaseQuantity'] ?? null)
                || $line['purchaseQuantity'] < $line['requiredQuantity']
                || ! is_bool($line['priced'] ?? null)
                || ! is_array($line['sourceItemIds'] ?? null)
                || ! is_array($line['sourceSnapshotIds'] ?? null)
                || ! is_array($line['sourceLineKeys'] ?? null)
                || ! array_is_list($line['sourceItemIds'])
                || ! array_is_list($line['sourceSnapshotIds'])
                || ! array_is_list($line['sourceLineKeys'])
                || count($line['sourceSnapshotIds']) === 0
                || count($line['sourceSnapshotIds']) !== count(array_unique($line['sourceSnapshotIds']))
                || ! collect($line['sourceItemIds'])->every(fn ($id) => is_string($id) && Str::isUuid($id))
                || ! collect($line['sourceLineKeys'])->every(fn ($key) => is_string($key) && $key !== '')
                || (isset($line['packageQuantity']) && (! $this->safeQuantity($line['packageQuantity']) || $line['packageQuantity'] <= 0))
                || (isset($line['packageCount']) && (! is_int($line['packageCount']) || $line['packageCount'] < 0 || ! isset($line['packageQuantity'])))
                || ($line['priced'] && (! $this->safeMoney($line['estimatedCost'] ?? null) || ! $this->safeMoney($line['unitPrice'] ?? null)))
                || (! $line['priced'] && (isset($line['estimatedCost']) || isset($line['unitPrice'])))
            ) {
                throw ValidationException::withMessages(['shopping' => 'A shopping line has invalid quantities, cost, or provenance.']);
            }
        }
        if (count(array_filter($payload['lines'], fn ($line) => ! $line['priced'])) !== $payload['unpricedCount']
            || ! collect($payload['subtotals'])->every(fn ($money) => $this->safeMoney($money))
            || (isset($payload['overallEstimate']) && ! $this->safeMoney($payload['overallEstimate']))) {
            throw ValidationException::withMessages(['shopping' => 'Shopping totals do not match the contract.']);
        }
    }

    private function safeQuantity(mixed $value): bool
    {
        return (is_int($value) || is_float($value)) && is_finite((float) $value) && $value >= 0 && $value <= 1e12;
    }

    private function safeMoney(mixed $money): bool
    {
        return is_array($money) && count($money) === 2
            && is_string($money['currency'] ?? null) && preg_match('/^[A-Z]{3}$/', $money['currency']) === 1
            && is_int($money['minorUnits'] ?? null) && $money['minorUnits'] >= 0 && $money['minorUnits'] <= PHP_INT_MAX;
    }

    /** @param array<string, mixed> $payload */
    private function appendSnapshot(ProjectItem $item, string $requestId, array $payload): ProjectItemSnapshot
    {
        return $item->snapshots()->create([
            'id' => (string) Str::uuid(),
            'confirmation_request_id' => $requestId,
            'schema_version' => ProjectSnapshotValidator::SCHEMA_VERSION,
            'payload_json' => $payload,
            'payload_sha256' => JsonDataComparator::digest($payload),
            'calculated_at' => $payload['calculatedAt'],
        ]);
    }

    private function advanceRevision(Project $project): void
    {
        $project->forceFill(['revision' => $project->revision + 1, 'last_calculated_at' => now()])->save();
    }
}
