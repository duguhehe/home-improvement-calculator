import type { CalculationResult, NormalizedInput, UnitSystem } from '../calculator/contracts.ts';
import type { CalculatorDefinition } from '../calculator/definition.ts';
import type { CalculatorExecution } from '../calculator/engine.ts';
import type { CalculatorResultViewModel } from '../calculator/result-view-model.ts';
import type { RawCalculatorInput } from '../calculator/validation.ts';
import { normalizeCalculatorInput } from '../calculator/validation.ts';

export const PROJECT_SNAPSHOT_SCHEMA_VERSION = '1.0.0';

export type ProjectItemSnapshotV1 = Readonly<{
    schemaVersion: typeof PROJECT_SNAPSHOT_SCHEMA_VERSION;
    calculatorKey: string;
    definition: Readonly<{ key: string; version: string }>;
    formula: Readonly<{ key: string; version: string }>;
    manifest: Readonly<{ schemaVersion: string; digest: string }>;
    unitSystem: UnitSystem;
    rawInput: RawCalculatorInput;
    normalizedInput: NormalizedInput;
    result: CalculationResult;
    viewModel: CalculatorResultViewModel;
    calculatedAt: string;
}>;

function assertJsonSafe(value: unknown, depth = 0): void {
    if (depth > 10) throw new RangeError('Snapshot nesting is too deep.');
    if (typeof value === 'number' && !Number.isFinite(value)) throw new RangeError('Non-finite snapshot number.');
    if (typeof value === 'string' && (value.length > 4096 || /<[^>]*>/.test(value))) {
        throw new RangeError('Snapshot text is invalid.');
    }
    if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint' || value === undefined) {
        throw new TypeError('Snapshot value cannot be serialized.');
    }
    if (Array.isArray(value)) value.forEach((child) => assertJsonSafe(child, depth + 1));
    else if (value !== null && typeof value === 'object') {
        Object.entries(value).forEach(([key, child]) => {
            if (['__proto__', 'constructor', 'prototype', 'token', 'password', 'secret'].includes(key.toLowerCase())) {
                throw new TypeError('Snapshot key is not allowed.');
            }
            assertJsonSafe(child, depth + 1);
        });
    }
}

export function parseProjectSnapshot(value: unknown): ProjectItemSnapshotV1 {
    assertJsonSafe(value);
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new TypeError('Snapshot must be an object.');
    }
    const candidate = value as Partial<ProjectItemSnapshotV1>;
    const keys = Object.keys(candidate).sort();
    if (
        keys.join('|') !==
            [
                'schemaVersion',
                'calculatorKey',
                'definition',
                'formula',
                'manifest',
                'unitSystem',
                'rawInput',
                'normalizedInput',
                'result',
                'viewModel',
                'calculatedAt',
            ]
                .sort()
                .join('|') ||
        candidate.schemaVersion !== PROJECT_SNAPSHOT_SCHEMA_VERSION ||
        !candidate.result?.ok ||
        candidate.result.errors.length > 0 ||
        candidate.result.calculatorKey !== candidate.calculatorKey ||
        candidate.result.formula.key !== candidate.formula?.key ||
        candidate.result.formula.version !== candidate.formula?.version ||
        (candidate.unitSystem !== 'imperial' && candidate.unitSystem !== 'metric') ||
        !candidate.rawInput ||
        !candidate.normalizedInput ||
        !candidate.viewModel ||
        typeof candidate.calculatedAt !== 'string'
    ) {
        throw new TypeError('Snapshot contract or version is unsupported.');
    }
    const json = JSON.stringify(candidate);
    if (json.length > 196608) throw new RangeError('Snapshot is too large.');
    return JSON.parse(json) as ProjectItemSnapshotV1;
}

export function createProjectSnapshot(
    definition: CalculatorDefinition,
    rawInput: RawCalculatorInput,
    unitSystem: UnitSystem,
    execution: CalculatorExecution,
    manifest: Readonly<{ schemaVersion: string; digest: string }>,
    calculatedAt = new Date().toISOString(),
): ProjectItemSnapshotV1 {
    if (!execution.result.ok) throw new TypeError('Only a successful calculation may be saved.');
    const normalized = normalizeCalculatorInput(definition, rawInput, unitSystem);
    if (!normalized.ok) throw new TypeError('Saved calculator input is invalid.');
    return parseProjectSnapshot({
        schemaVersion: PROJECT_SNAPSHOT_SCHEMA_VERSION,
        calculatorKey: definition.key,
        definition: { key: definition.key, version: definition.version },
        formula: { key: execution.result.formula.key, version: execution.result.formula.version },
        manifest,
        unitSystem,
        rawInput,
        normalizedInput: normalized.value,
        result: execution.result,
        viewModel: execution.viewModel,
        calculatedAt,
    });
}

export function restoreProjectInputs(
    snapshot: ProjectItemSnapshotV1,
): Readonly<{ unitSystem: UnitSystem; rawInput: RawCalculatorInput }> {
    const validated = parseProjectSnapshot(snapshot);
    return { unitSystem: validated.unitSystem, rawInput: validated.rawInput };
}

export type SnapshotDifference = Readonly<{
    key: string;
    label: string;
    before: number | null;
    after: number | null;
    unit: string;
    beforeDisplay: string;
    afterDisplay: string;
}>;

export function compareProjectSnapshots(
    previous: ProjectItemSnapshotV1,
    candidate: ProjectItemSnapshotV1,
): readonly SnapshotDifference[] {
    if (previous.calculatorKey !== candidate.calculatorKey)
        throw new TypeError('Cannot compare different calculators.');
    const oldMetrics = new Map(previous.result.metrics.map((metric) => [metric.key, metric]));
    const newMetrics = new Map(candidate.result.metrics.map((metric) => [metric.key, metric]));
    const display = (snapshot: ProjectItemSnapshotV1, key: string): string | undefined => {
        const metric = snapshot.viewModel.sections
            .flatMap((section) => section.metrics)
            .find((entry) => entry.key === key);
        return metric ? `${metric.value}${metric.unit ? ` ${metric.unit}` : ''}` : undefined;
    };
    return [...new Set([...oldMetrics.keys(), ...newMetrics.keys()])].map((key) => ({
        key,
        label: newMetrics.get(key)?.label ?? oldMetrics.get(key)?.label ?? key,
        before: oldMetrics.get(key)?.value ?? null,
        after: newMetrics.get(key)?.value ?? null,
        unit: newMetrics.get(key)?.unit ?? oldMetrics.get(key)?.unit ?? '',
        beforeDisplay: display(previous, key) ?? 'not available',
        afterDisplay: display(candidate, key) ?? 'not available',
    }));
}
