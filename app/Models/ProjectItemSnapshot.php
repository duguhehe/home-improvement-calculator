<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

class ProjectItemSnapshot extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'project_item_id', 'confirmation_request_id', 'schema_version', 'payload_json', 'payload_sha256', 'calculated_at'];

    protected function casts(): array
    {
        return ['payload_json' => 'array', 'calculated_at' => 'datetime', 'created_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Project item snapshots are immutable.'));
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(ProjectItem::class, 'project_item_id');
    }
}
