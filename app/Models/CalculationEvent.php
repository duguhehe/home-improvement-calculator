<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CalculationEvent extends Model
{
    protected $fillable = [
        'calculator_id', 'anonymous_session_id', 'unit_system', 'event_type', 'schema_version',
        'input_shape_json', 'result_summary_json', 'context_json', 'referrer_group', 'country_code',
    ];

    protected function casts(): array
    {
        return [
            'input_shape_json' => 'array',
            'result_summary_json' => 'array',
            'context_json' => 'array',
        ];
    }

    public function calculator(): BelongsTo
    {
        return $this->belongsTo(Calculator::class);
    }
}
