<?php

namespace App\Services;

use App\Models\Calculator;
use Illuminate\Support\Facades\Schema;

class CmsIntegrityService
{
    public function __construct(private readonly CalculatorPublicationService $publication) {}

    /** @return array{valid: bool, published: int, issues: list<string>} */
    public function validatePublishedCatalog(): array
    {
        if (! Schema::hasTable('calculators')) {
            return ['valid' => false, 'published' => 0, 'issues' => ['CMS tables are unavailable.']];
        }
        $issues = [];
        $calculators = Calculator::query()->published()->get();
        foreach ($calculators as $calculator) {
            foreach ($this->publication->validationErrors($calculator) as $error) {
                $issues[] = "{$calculator->key}: {$error}";
            }
        }

        return ['valid' => $issues === [], 'published' => $calculators->count(), 'issues' => $issues];
    }
}
