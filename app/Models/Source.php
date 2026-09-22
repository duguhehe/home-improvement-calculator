<?php

namespace App\Models;

use App\Models\Concerns\HasPublicationStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Source extends Model
{
    use HasFactory, HasPublicationStatus;

    protected $fillable = [
        'key', 'publisher', 'title', 'citation', 'source_type', 'jurisdiction', 'source_url', 'retrieved_at',
        'effective_at', 'version', 'applicability', 'limitations_json', 'status', 'is_active', 'created_by',
        'updated_by', 'published_by', 'published_at',
    ];

    protected function casts(): array
    {
        return [
            'retrieved_at' => 'date', 'effective_at' => 'date', 'limitations_json' => 'array',
            'is_active' => 'boolean', 'published_at' => 'datetime',
        ];
    }

    public function calculators(): BelongsToMany
    {
        return $this->belongsToMany(Calculator::class)->withPivot(['is_required', 'sort_order']);
    }

    public function ruleSets(): HasMany
    {
        return $this->hasMany(CalculatorRuleSet::class);
    }

    public function materials(): HasMany
    {
        return $this->hasMany(Material::class);
    }

    public function packages(): HasMany
    {
        return $this->hasMany(MaterialPackage::class);
    }
}
