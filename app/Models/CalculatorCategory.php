<?php

namespace App\Models;

use App\Models\Concerns\HasPublicationStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class CalculatorCategory extends Model
{
    use HasFactory, HasPublicationStatus;

    protected $fillable = [
        'key', 'name', 'slug', 'summary', 'content_schema_version', 'content_json', 'seo_title',
        'meta_description', 'status', 'sort_order', 'published_at', 'seed_version', 'seed_payload_hash',
        'editorially_reviewed_at', 'editorial_review_note', 'created_by', 'updated_by', 'published_by',
    ];

    protected function casts(): array
    {
        return ['content_json' => 'array', 'published_at' => 'datetime', 'editorially_reviewed_at' => 'datetime'];
    }

    public function calculators(): HasMany
    {
        return $this->hasMany(Calculator::class);
    }

    public function guides(): HasMany
    {
        return $this->hasMany(Guide::class);
    }

    public function internalLinks(): MorphMany
    {
        return $this->morphMany(InternalLink::class, 'source');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
