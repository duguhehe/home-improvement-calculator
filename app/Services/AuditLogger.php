<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class AuditLogger
{
    /** @param array<string, mixed>|null $before
     * @param  array<string, mixed>|null  $after
     */
    public function record(?User $actor, string $action, Model $entity, ?array $before = null, ?array $after = null): AuditLog
    {
        return AuditLog::query()->create([
            'actor_id' => $actor?->getKey(),
            'action' => $action,
            'entity_type' => $entity->getMorphClass(),
            'entity_id' => $entity->getKey(),
            'request_id' => (string) Str::uuid(),
            'before_summary' => $this->safeSummary($before),
            'after_summary' => $this->safeSummary($after),
        ]);
    }

    /** @param array<string, mixed>|null $values
     * @return array<string, mixed>|null
     */
    public function safeSummary(?array $values): ?array
    {
        if ($values === null) {
            return null;
        }
        $safe = [];
        foreach (array_slice($values, 0, 40, true) as $key => $value) {
            if (preg_match('/password|token|session|cookie|csrf|authorization|secret/i', (string) $key)) {
                continue;
            }
            if (is_string($value)) {
                $safe[$key] = Str::limit($value, 500, '…');
            } elseif (is_scalar($value) || $value === null) {
                $safe[$key] = $value;
            } elseif (is_array($value)) {
                $safe[$key] = ['summary' => 'structured_data', 'items' => min(count($value), 100)];
            }
        }

        return $safe;
    }
}
