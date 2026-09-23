<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'anonymous_token_hash', 'name', 'unit_system', 'currency', 'region_code', 'status', 'revision', 'last_calculated_at'];

    protected $hidden = ['anonymous_token_hash'];

    protected function casts(): array
    {
        return ['last_calculated_at' => 'datetime'];
    }

    public function items(): HasMany
    {
        return $this->hasMany(ProjectItem::class)->whereNull('removed_at')->orderBy('position');
    }

    public function allItems(): HasMany
    {
        return $this->hasMany(ProjectItem::class);
    }

    public function shoppingSnapshots(): HasMany
    {
        return $this->hasMany(ProjectShoppingSnapshot::class);
    }

    public function shares(): HasMany
    {
        return $this->hasMany(ProjectShare::class);
    }
}
