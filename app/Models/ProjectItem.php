<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProjectItem extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'project_id', 'calculator_id', 'name', 'position', 'current_snapshot_id', 'add_request_id', 'removed_at'];

    protected function casts(): array
    {
        return ['removed_at' => 'datetime'];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function calculator(): BelongsTo
    {
        return $this->belongsTo(Calculator::class);
    }

    public function snapshots(): HasMany
    {
        return $this->hasMany(ProjectItemSnapshot::class);
    }

    public function currentSnapshot(): BelongsTo
    {
        return $this->belongsTo(ProjectItemSnapshot::class, 'current_snapshot_id');
    }
}
