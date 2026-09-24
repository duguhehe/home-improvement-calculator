<?php

namespace App\Models;

use App\Models\Concerns\HasPublicationStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class Guide extends Model
{
    use HasFactory, HasPublicationStatus;

    protected $fillable = [
        'calculator_category_id', 'key', 'title', 'slug', 'path', 'excerpt', 'content_schema_version',
        'content_json', 'seo_title', 'meta_description', 'status', 'indexing_status', 'published_at',
        'seed_version', 'seed_payload_hash', 'editorially_reviewed_at', 'editorial_review_note',
        'created_by', 'updated_by', 'published_by',
    ];

    protected function casts(): array
    {
        return ['content_json' => 'array', 'published_at' => 'datetime', 'editorially_reviewed_at' => 'datetime'];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(CalculatorCategory::class, 'calculator_category_id');
    }

    public function internalLinks(): MorphMany
    {
        return $this->morphMany(InternalLink::class, 'source');
    }
}
