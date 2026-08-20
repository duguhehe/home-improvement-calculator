import type { CalculatorDefinition } from '../definition.ts';
import {
    STAGE1_DUMMY_DEFINITION_ID,
    STAGE1_DUMMY_FORMULA_ID,
    STAGE1_DUMMY_METRIC_ID,
} from '../stage1-dummy-identifiers.ts';

export const STAGE1_DUMMY_DEFINITION: CalculatorDefinition = {
    key: STAGE1_DUMMY_DEFINITION_ID,
    version: '1.0.0',
    title: 'Calculator Core Preview',
    description: 'A development-only fixture that exercises the universal calculation pipeline.',
    route: '/__dev/calculator-preview',
    visibility: 'development',
    formula: { key: STAGE1_DUMMY_FORMULA_ID, version: '1.0.0' },
    unitSystems: ['imperial', 'metric'],
    defaultUnitSystem: 'imperial',
    fields: [
        {
            key: 'project_length',
            kind: 'measurement',
            label: 'Project length',
            description: 'Use an explicit feet/inches value or a metric length.',
            required: true,
            quantity: 'length',
            safeRangeSi: { min: 0.001, max: 1_000 },
            units: { imperial: ['ft'], metric: ['m'] },
            defaultUnit: { imperial: 'ft', metric: 'm' },
            imperialFormat: 'feet_inches',
            precision: 'length_practical',
            inputMode: 'text',
        },
    ],
    rules: [],
    materials: [],
    renderer: {
        sections: [{ key: 'primary', title: 'Normalized result', metricKeys: [STAGE1_DUMMY_METRIC_ID] }],
    },
    analyticsEvents: [],
};
