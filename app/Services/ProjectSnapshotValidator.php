<?php

namespace App\Services;

use App\Models\Calculator;
use Illuminate\Validation\ValidationException;
use JsonException;

final class ProjectSnapshotValidator
{
    public const SCHEMA_VERSION = '1.0.0';

    public function __construct(private readonly CalculatorManifestService $manifest) {}

    /** @param array<string, mixed> $payload */
    public function validateNew(Calculator $calculator, array $payload): void
    {
        $this->validateStored($payload);
        $definition = $this->manifest->definition($calculator->definition_key, $calculator->definition_version);
        $manifest = $this->manifest->load();
        if (! is_array($definition)
            || $calculator->status !== 'published'
            || ($definition['formula']['identifier'] ?? null) !== $calculator->formula_key
            || ($definition['formula']['version'] ?? null) !== $calculator->formula_version
            || ($payload['calculatorKey'] ?? null) !== $calculator->key
            || ($payload['definition'] ?? null) !== ['key' => $calculator->definition_key, 'version' => $calculator->definition_version]
            || ($payload['formula'] ?? null) !== ['key' => $calculator->formula_key, 'version' => $calculator->formula_version]
            || ($payload['manifest'] ?? null) !== ['schemaVersion' => $manifest['schemaVersion'], 'digest' => $manifest['digest']]
        ) {
            self::reject('snapshot', 'The published calculator or its versioned manifest does not match this result.');
        }

        $allowedInputs = $definition['inputFields'] ?? null;
        if (! is_array($allowedInputs) || ! is_array($payload['rawInput'] ?? null)) {
            self::reject('snapshot.rawInput', 'The saved inputs are invalid.');
        }
        foreach (array_keys($payload['rawInput']) as $key) {
            if (! in_array($key, $allowedInputs, true) && ! (str_ends_with((string) $key, '_unit') && in_array(substr((string) $key, 0, -5), $allowedInputs, true))) {
                self::reject('snapshot.rawInput', 'A saved input is not declared by this calculator.');
            }
        }

        $declared = collect($definition['declaredRules'] ?? [])->map(fn (array $ref) => $ref['key'].'@'.$ref['version'])->all();
        foreach ($payload['result']['provenance']['rules'] as $rule) {
            if (! in_array(($rule['key'] ?? '').'@'.($rule['version'] ?? ''), $declared, true)) {
                self::reject('snapshot.result.provenance', 'The result refers to an undeclared rule version.');
            }
        }
    }

    /** @param array<string, mixed> $payload */
    public function validateStored(array $payload): void
    {
        $actualKeys = array_keys($payload);
        $contractKeys = ['schemaVersion', 'calculatorKey', 'definition', 'formula', 'manifest', 'unitSystem', 'rawInput', 'normalizedInput', 'result', 'viewModel', 'calculatedAt'];
        sort($actualKeys);
        sort($contractKeys);
        if ($actualKeys !== $contractKeys) {
            self::reject('snapshot', 'The snapshot contract has missing or unknown fields.');
        }
        if (($payload['schemaVersion'] ?? null) !== self::SCHEMA_VERSION
            || ! in_array($payload['unitSystem'] ?? null, ['imperial', 'metric'], true)
            || ! is_string($payload['calculatorKey'] ?? null)
            || ! is_array($payload['rawInput'] ?? null)
            || ! is_array($payload['normalizedInput'] ?? null)
            || ! is_array($payload['result'] ?? null)
            || ! is_array($payload['viewModel'] ?? null)
            || ! is_string($payload['calculatedAt'] ?? null)
            || ! preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/', $payload['calculatedAt'])
        ) {
            self::reject('snapshot', 'The snapshot schema or required fields are invalid.');
        }
        foreach (['definition', 'formula', 'manifest'] as $key) {
            if (! is_array($payload[$key]) || count($payload[$key]) !== 2 || ! collect($payload[$key])->every(fn ($value) => is_string($value) && $value !== '')) {
                self::reject('snapshot.'.$key, 'Version provenance is incomplete.');
            }
        }
        $result = $payload['result'];
        $required = ['ok', 'calculatorKey', 'formula', 'unitSystem', 'metrics', 'shoppingList', 'steps', 'assumptions', 'warnings', 'errors', 'provenance'];
        if (array_diff($required, array_keys($result)) !== []
            || array_diff(array_keys($result), [...$required, 'visualization']) !== []
            || ($result['ok'] ?? null) !== true
            || ($result['calculatorKey'] ?? null) !== $payload['calculatorKey']
            || ($result['formula'] ?? null) !== $payload['formula']
            || ($result['unitSystem'] ?? null) !== $payload['unitSystem']
            || ($result['errors'] ?? null) !== []
            || ! is_array($result['metrics'] ?? null)
            || ! is_array($result['shoppingList'] ?? null)
            || ! is_array($result['provenance']['rules'] ?? null)
            || ! is_array($result['provenance']['materials'] ?? null)
            || ($result['provenance']['formula'] ?? null) !== $payload['formula']
        ) {
            self::reject('snapshot.result', 'Only a complete successful calculator result may be saved.');
        }
        foreach ($result['metrics'] as $metric) {
            if (! is_array($metric) || ! is_string($metric['key'] ?? null) || ! is_string($metric['unit'] ?? null)
                || ! (is_int($metric['value'] ?? null) || is_float($metric['value'] ?? null))
                || ! is_finite((float) $metric['value']) || abs($metric['value']) > 1e12) {
                self::reject('snapshot.result.metrics', 'A result metric is invalid.');
            }
        }
        foreach ($result['shoppingList'] as $line) {
            if (! is_array($line) || ! is_string($line['key'] ?? null) || ! is_string($line['unit'] ?? null)
                || ! (is_int($line['requiredQuantity'] ?? null) || is_float($line['requiredQuantity'] ?? null))
                || ! (is_int($line['purchaseQuantity'] ?? null) || is_float($line['purchaseQuantity'] ?? null))
                || ! is_finite((float) $line['requiredQuantity']) || ! is_finite((float) $line['purchaseQuantity'])
                || $line['requiredQuantity'] > 1e12 || $line['purchaseQuantity'] > 1e12
                || $line['requiredQuantity'] < 0 || $line['purchaseQuantity'] < $line['requiredQuantity']
            ) {
                self::reject('snapshot.result.shoppingList', 'A material line is invalid.');
            }
            if (isset($line['estimatedCost']) && (! is_array($line['estimatedCost']) || ! is_int($line['estimatedCost']['minorUnits'] ?? null)
                || $line['estimatedCost']['minorUnits'] < 0 || ! preg_match('/^[A-Z]{3}$/', (string) ($line['estimatedCost']['currency'] ?? '')))) {
                self::reject('snapshot.result.shoppingList', 'A material cost is invalid.');
            }
        }
        foreach (['rules', 'materials'] as $kind) {
            foreach ($result['provenance'][$kind] as $ref) {
                if (! is_array($ref) || ! is_string($ref['key'] ?? null) || $ref['key'] === ''
                    || ! is_string($ref['version'] ?? null) || $ref['version'] === '') {
                    self::reject('snapshot.result.provenance', 'Rule or material version provenance is invalid.');
                }
            }
        }
        $this->assertSafeJson($payload);
    }

    /** @param array<string, mixed> $payload */
    private function assertSafeJson(array $payload): void
    {
        $nodes = 0;
        $visit = function (mixed $value, int $depth) use (&$visit, &$nodes): void {
            $nodes++;
            if ($depth > 10 || $nodes > 10000) {
                self::reject('snapshot', 'The snapshot is too deeply nested or complex.');
            }
            if (is_float($value) && ! is_finite($value)) {
                self::reject('snapshot', 'Non-finite numbers are not allowed.');
            }
            if (is_string($value) && (strlen($value) > 4096 || preg_match('/<[^>]*>|\b(?:NaN|Infinity)\b/i', $value))) {
                self::reject('snapshot', 'Markup, invalid numbers, or oversized text are not allowed.');
            }
            if (is_array($value)) {
                foreach ($value as $key => $nested) {
                    if (is_string($key) && (preg_match('/[^a-zA-Z0-9_]/', $key) || in_array(strtolower($key), ['__proto__', 'constructor', 'prototype', 'token', 'password', 'secret'], true))) {
                        self::reject('snapshot', 'A snapshot field is not allowed.');
                    }
                    $visit($nested, $depth + 1);
                }
            }
        };
        $visit($payload, 0);
        try {
            $encoded = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            self::reject('snapshot', 'The snapshot cannot be serialized safely.');
        }
        if (strlen($encoded) > 196608) {
            self::reject('snapshot', 'The snapshot is too large.');
        }
    }

    private static function reject(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
