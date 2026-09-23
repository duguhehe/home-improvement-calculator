<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

class ProjectShoppingLine extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'project_shopping_snapshot_id', 'compatibility_key', 'line_json', 'source_snapshot_ids_json', 'position'];

    protected function casts(): array
    {
        return ['line_json' => 'array', 'source_snapshot_ids_json' => 'array'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Shopping lines are immutable.'));
    }

    public function snapshot(): BelongsTo
    {
        return $this->belongsTo(ProjectShoppingSnapshot::class, 'project_shopping_snapshot_id');
    }
}
