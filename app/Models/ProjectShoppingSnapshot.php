<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use LogicException;

class ProjectShoppingSnapshot extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'project_id', 'version', 'source_revision', 'schema_version', 'source_snapshot_ids_json', 'summary_json', 'payload_sha256'];

    protected function casts(): array
    {
        return ['source_snapshot_ids_json' => 'array', 'summary_json' => 'array', 'created_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Shopping snapshots are immutable.'));
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function lines(): HasMany
    {
        return $this->hasMany(ProjectShoppingLine::class)->orderBy('position');
    }
}
