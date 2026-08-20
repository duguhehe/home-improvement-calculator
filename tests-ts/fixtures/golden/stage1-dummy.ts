import type { UnitSystem } from '../../../resources/js/calculator/contracts.ts';

export type GoldenFixture = Readonly<{
    key: string;
    calculatorKey: string;
    definitionVersion: string;
    formula: Readonly<{ key: string; version: string }>;
    unitSystem: UnitSystem;
    input: Readonly<Record<string, unknown>>;
    expected: Readonly<{
        metricKey: string;
        siValue: number;
        displayValue: string;
        displayUnit: string;
    }>;
}>;

export const STAGE1_DUMMY_GOLDEN_FIXTURES: readonly GoldenFixture[] = [
    {
        key: 'imperial_explicit_feet_inches',
        calculatorKey: 'stage1_dummy_preview',
        definitionVersion: '1.0.0',
        formula: { key: 'stage1_dummy_passthrough', version: '1.0.0' },
        unitSystem: 'imperial',
        input: { project_length: '12 ft 6 in' },
        expected: {
            metricKey: 'normalized_length',
            siValue: 3.81,
            displayValue: '12.5',
            displayUnit: 'ft',
        },
    },
    {
        key: 'metric_decimal',
        calculatorKey: 'stage1_dummy_preview',
        definitionVersion: '1.0.0',
        formula: { key: 'stage1_dummy_passthrough', version: '1.0.0' },
        unitSystem: 'metric',
        input: { project_length: '3.81', project_length_unit: 'm' },
        expected: {
            metricKey: 'normalized_length',
            siValue: 3.81,
            displayValue: '3.81',
            displayUnit: 'm',
        },
    },
];
