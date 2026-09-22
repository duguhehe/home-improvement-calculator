<?php

namespace App\Models;

use App\Models\Concerns\HasPublicationStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CalculatorCategory extends Model
{
    use HasFactory, HasPublicationStatus;

    protected $fillable = [
        'key', 'name', 'slug', 'summary', 'content_schema_version', 'content_json', 'seo_title',
        'meta_description', 'status', 'sort_order', 'published_at', 'created_by', 'updated_by', 'published_by',
    ];

    protected function casts(): array
    {
        return ['content_json' => 'array', 'published_at' => 'datetime'];
    }

    public function calculators(): HasMany
    {
        return $this->hasMany(Calculator::class);
    }

    public function guides(): HasMany
    {
        return $this->hasMany(Guide::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
