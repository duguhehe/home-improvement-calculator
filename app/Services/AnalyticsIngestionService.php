<?php

namespace App\Services;

use App\Models\CalculationEvent;
use App\Models\Calculator;
use InvalidArgumentException;

final class AnalyticsIngestionService
{
    public function __construct(private readonly AnalyticsEventDictionary $dictionary) {}

    /** @param array<string, mixed> $payload */
    public function record(string $eventKey, string $schemaVersion, array $payload): CalculationEvent
    {
        $safe = $this->dictionary->validate($eventKey, $schemaVersion, $payload);
        $calculator = null;
        if (isset($safe['calculatorKey'])) {
            $calculator = Calculator::query()->where('key', $safe['calculatorKey'])->first();
            if ($calculator === null) {
                throw new InvalidArgumentException('Analytics calculator key is unavailable.');
            }
        }

        $inputShape = isset($safe['validationErrorCodes'])
            ? ['validation_error_codes' => $safe['validationErrorCodes']]
            : null;
        $resultSummary = isset($safe['performanceBucket'])
            ? ['performance_bucket' => $safe['performanceBucket']]
            : null;
        $context = array_filter([
            'calculator_key' => $safe['calculatorKey'] ?? null,
            'formula_version' => $calculator?->formula_version,
            'page_category' => $safe['pageCategory'] ?? null,
            'destination_key' => $safe['destinationKey'] ?? null,
            'target_key' => $safe['targetKey'] ?? null,
        ], fn (mixed $value): bool => $value !== null);

        return CalculationEvent::query()->create([
            'calculator_id' => $calculator?->getKey(),
            'anonymous_session_id' => null,
            'unit_system' => $safe['unitSystem'] ?? null,
            'event_type' => $eventKey,
            'schema_version' => $schemaVersion,
            'input_shape_json' => $inputShape,
            'result_summary_json' => $resultSummary,
            'context_json' => $context === [] ? null : $context,
            'referrer_group' => $safe['referrerGroup'] ?? null,
            'country_code' => null,
        ]);
    }
}
