<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MaterialPackage extends Model
{
    use HasFactory;

    protected $fillable = [
        'material_id', 'source_id', 'key', 'name', 'quantity_si', 'quantity_unit', 'units_per_package',
        'default_price_minor', 'currency', 'region_code', 'valid_from', 'valid_to', 'version', 'status',
        'is_active', 'created_by', 'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'quantity_si' => 'decimal:8', 'units_per_package' => 'integer', 'default_price_minor' => 'integer',
            'valid_from' => 'date', 'valid_to' => 'date', 'is_active' => 'boolean',
        ];
    }

    public function material(): BelongsTo
    {
        return $this->belongsTo(Material::class);
    }

    public function source(): BelongsTo
    {
        return $this->belongsTo(Source::class);
    }
}
