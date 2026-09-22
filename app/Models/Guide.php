<?php

namespace App\Models;

use App\Models\Concerns\HasPublicationStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Guide extends Model
{
    use HasFactory, HasPublicationStatus;

    protected $fillable = [
        'calculator_category_id', 'key', 'title', 'slug', 'path', 'excerpt', 'content_schema_version',
        'content_json', 'seo_title', 'meta_description', 'status', 'indexing_status', 'published_at',
        'created_by', 'updated_by', 'published_by',
    ];

    protected function casts(): array
    {
        return ['content_json' => 'array', 'published_at' => 'datetime'];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(CalculatorCategory::class, 'calculator_category_id');
    }
}
