<?php

namespace App\Models;

use App\Models\Concerns\HasPublicationStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class CalculatorRuleSet extends Model
{
    use HasFactory, HasPublicationStatus;

    protected $fillable = [
        'source_id', 'key', 'version', 'schema_version', 'status', 'applicability_json', 'rules_json',
        'region_code', 'effective_at', 'is_active', 'created_by', 'updated_by', 'published_by', 'published_at',
    ];

    protected function casts(): array
    {
        return [
            'applicability_json' => 'array', 'rules_json' => 'array', 'effective_at' => 'date',
            'is_active' => 'boolean', 'published_at' => 'datetime',
        ];
    }

    public function source(): BelongsTo
    {
        return $this->belongsTo(Source::class);
    }

    public function calculators(): BelongsToMany
    {
        return $this->belongsToMany(Calculator::class, 'calculator_rule_set')->withPivot('is_required');
    }
}
