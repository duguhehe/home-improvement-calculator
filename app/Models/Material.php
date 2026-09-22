<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Material extends Model
{
    use HasFactory;

    protected $fillable = [
        'key', 'name', 'category', 'base_unit', 'default_density_kg_m3', 'attributes_json', 'status',
        'is_active', 'source_id', 'created_by', 'updated_by',
    ];

    protected function casts(): array
    {
        return ['attributes_json' => 'array', 'default_density_kg_m3' => 'decimal:4', 'is_active' => 'boolean'];
    }

    public function packages(): HasMany
    {
        return $this->hasMany(MaterialPackage::class);
    }

    public function source(): BelongsTo
    {
        return $this->belongsTo(Source::class);
    }

    public function calculators(): BelongsToMany
    {
        return $this->belongsToMany(Calculator::class)->withPivot('is_required');
    }
}
