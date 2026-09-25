<?php

namespace App\Services;

use InvalidArgumentException;
use JsonException;
use RuntimeException;

final class AnalyticsEventDictionary
{
    /** @var array<string, mixed>|null */
    private ?array $dictionary = null;

    /** @return array<string, mixed> */
    public function all(): array
    {
        if ($this->dictionary !== null) {
            return $this->dictionary;
        }

        $path = config('monetization.analytics.dictionary');
        if (! is_string($path) || ! is_file($path)) {
            throw new RuntimeException('The analytics event dictionary is unavailable.');
        }

        try {
            $decoded = json_decode((string) file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            throw new RuntimeException('The analytics event dictionary is not valid JSON.', previous: $exception);
        }
        if (! is_array($decoded)) {
            throw new RuntimeException('The analytics event dictionary must be an object.');
        }
        $this->assertDictionary($decoded);

        return $this->dictionary = $decoded;
    }

    /** @return array<string, mixed> */
    public function event(string $eventKey): array
    {
        $event = $this->all()['events'][$eventKey] ?? null;
        if (! is_array($event)) {
            throw new InvalidArgumentException('Unknown analytics event key.');
        }

        return $event;
    }

    /** @param array<string, mixed> $payload
     * @return array<string, mixed>
     */
    public function validate(string $eventKey, string $schemaVersion, array $payload): array
    {
        $dictionary = $this->all();
        $event = $this->event($eventKey);
        if ($schemaVersion !== $event['schemaVersion']) {
            throw new InvalidArgumentException('Analytics event schema version mismatch.');
        }

        $encoded = json_encode($payload, JSON_THROW_ON_ERROR);
        if (strlen($encoded) > (int) $dictionary['maxPayloadBytes']) {
            throw new InvalidArgumentException('Analytics event payload exceeds the size limit.');
        }

        $allowed = $event['allowedFields'];
        $required = $event['requiredFields'];
        $forbidden = array_map(fn (string $field): string => mb_strtolower($field), $dictionary['forbiddenFields']);
        foreach (array_keys($payload) as $field) {
            if (! is_string($field) || in_array(mb_strtolower($field), $forbidden, true)) {
                throw new InvalidArgumentException('Analytics event payload contains a sensitive field.');
            }
            if (! in_array($field, $allowed, true)) {
                throw new InvalidArgumentException('Analytics event payload contains an unapproved field.');
            }
        }
        foreach ($required as $field) {
            if (! array_key_exists($field, $payload)) {
                throw new InvalidArgumentException("Analytics event payload is missing {$field}.");
            }
        }
        foreach ($payload as $field => $value) {
            $this->assertFieldValue($field, $value, $dictionary['fieldTypes'][$field] ?? null);
        }

        return $payload;
    }

    /** @param array<string, mixed> $dictionary */
    private function assertDictionary(array $dictionary): void
    {
        if (($dictionary['dictionaryVersion'] ?? null) !== '1.0.0') {
            throw new RuntimeException('Unsupported analytics dictionary version.');
        }
        if (! is_int($dictionary['maxPayloadBytes'] ?? null) || $dictionary['maxPayloadBytes'] < 256) {
            throw new RuntimeException('Analytics dictionary payload limit is invalid.');
        }
        if (! is_array($dictionary['forbiddenFields'] ?? null) || ! is_array($dictionary['fieldTypes'] ?? null) || ! is_array($dictionary['events'] ?? null)) {
            throw new RuntimeException('Analytics dictionary fields are incomplete.');
        }
        if (count($dictionary['events']) !== 13) {
            throw new RuntimeException('Analytics dictionary must contain the 13 approved Stage 10 events.');
        }
        foreach ($dictionary['events'] as $key => $event) {
            if (! is_string($key) || preg_match('/^[a-z][a-z0-9_]*$/', $key) !== 1 || ! is_array($event)) {
                throw new RuntimeException('Analytics dictionary contains an invalid event key.');
            }
            foreach (['schemaVersion', 'purpose', 'allowedFields', 'requiredFields', 'consentCategory', 'retentionClassification', 'ownership', 'samplingRate'] as $required) {
                if (! array_key_exists($required, $event)) {
                    throw new RuntimeException("Analytics event {$key} is incomplete.");
                }
            }
            if ($event['consentCategory'] !== 'analytics' || $event['retentionClassification'] !== 'aggregate_90_days') {
                throw new RuntimeException("Analytics event {$key} has an unsafe consent or retention classification.");
            }
            if (! is_array($event['allowedFields']) || ! is_array($event['requiredFields']) || array_diff($event['requiredFields'], $event['allowedFields']) !== []) {
                throw new RuntimeException("Analytics event {$key} has invalid field declarations.");
            }
        }
    }

    private function assertFieldValue(string $field, mixed $value, mixed $type): void
    {
        $stableKey = fn (mixed $candidate): bool => is_string($candidate)
            && strlen($candidate) <= 120
            && preg_match('/^[a-z0-9][a-z0-9_.-]*$/', $candidate) === 1;

        $valid = match ($type) {
            'stable_key' => $stableKey($value),
            'semantic_version' => is_string($value) && preg_match('/^\d+\.\d+\.\d+$/', $value) === 1,
            'unit_system' => in_array($value, ['imperial', 'metric'], true),
            'stable_key_array' => is_array($value) && count($value) <= 20
                && array_is_list($value) && collect($value)->every($stableKey),
            'referrer_group' => in_array($value, ['direct', 'internal', 'search', 'social', 'other'], true),
            'performance_bucket' => in_array($value, ['fast', 'needs_improvement', 'slow', 'unknown'], true),
            default => false,
        };
        if (! $valid) {
            throw new InvalidArgumentException("Analytics field {$field} has an invalid value.");
        }
    }
}
