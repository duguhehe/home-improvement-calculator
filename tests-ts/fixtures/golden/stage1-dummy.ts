import {
    STAGE1_DUMMY_DEFINITION_ID,
    STAGE1_DUMMY_FORMULA_ID,
    STAGE1_DUMMY_METRIC_ID,
} from '../../../resources/js/calculator/stage1-dummy-identifiers.ts';
import type { GoldenFixture } from './types.ts';

export const STAGE1_DUMMY_GOLDEN_FIXTURES: readonly GoldenFixture[] = [
    {
        id: 'imperial_explicit_feet_inches',
        calculatorKey: STAGE1_DUMMY_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: { key: STAGE1_DUMMY_FORMULA_ID, version: '1.0.0' },
        unitSystem: 'imperial',
        input: { project_length: '12 ft 6 in' },
        expectedMetrics: [
            {
                key: STAGE1_DUMMY_METRIC_ID,
                siValue: 3.81,
                displayValue: '12.5',
                displayUnit: 'ft',
            },
        ],
    },
    {
        id: 'metric_decimal',
        calculatorKey: STAGE1_DUMMY_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: { key: STAGE1_DUMMY_FORMULA_ID, version: '1.0.0' },
        unitSystem: 'metric',
        input: { project_length: '3.81', project_length_unit: 'm' },
        expectedMetrics: [
            {
                key: STAGE1_DUMMY_METRIC_ID,
                siValue: 3.81,
                displayValue: '3.81',
                displayUnit: 'm',
            },
        ],
    },
];
