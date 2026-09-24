<?php

namespace App\Models;

use App\Models\Concerns\HasPublicationStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class Calculator extends Model
{
    use HasFactory, HasPublicationStatus;

    protected $fillable = [
        'calculator_category_id', 'key', 'title', 'slug', 'path', 'short_description', 'definition_key',
        'definition_version', 'formula_key', 'formula_version', 'default_unit_system', 'supported_unit_systems',
        'content_schema_version', 'content_json', 'status', 'indexing_status', 'seo_title', 'meta_description',
        'h1', 'seed_version', 'seed_payload_hash', 'published_at', 'created_by', 'updated_by', 'published_by',
        'editorially_reviewed_at', 'editorial_review_note',
    ];

    protected function casts(): array
    {
        return [
            'supported_unit_systems' => 'array',
            'content_json' => 'array',
            'published_at' => 'datetime',
            'editorially_reviewed_at' => 'datetime',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(CalculatorCategory::class, 'calculator_category_id');
    }

    public function sources(): BelongsToMany
    {
        return $this->belongsToMany(Source::class)->withPivot(['is_required', 'sort_order']);
    }

    public function ruleSets(): BelongsToMany
    {
        return $this->belongsToMany(CalculatorRuleSet::class, 'calculator_rule_set')->withPivot('is_required');
    }

    public function materials(): BelongsToMany
    {
        return $this->belongsToMany(Material::class)->withPivot('is_required');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function publisher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'published_by');
    }

    public function internalLinks(): MorphMany
    {
        return $this->morphMany(InternalLink::class, 'source');
    }
}
