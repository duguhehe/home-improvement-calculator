import type { CalculatorDefinition } from '../definition.ts';

export const STAGE1_DUMMY_DEFINITION: CalculatorDefinition = {
    key: 'stage1_dummy_preview',
    version: '1.0.0',
    title: 'Calculator Core Preview',
    description: 'A development-only fixture that exercises the universal calculation pipeline.',
    route: '/__dev/calculator-preview',
    visibility: 'development',
    formula: { key: 'stage1_dummy_passthrough', version: '1.0.0' },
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
        sections: [{ key: 'primary', title: 'Normalized result', metricKeys: ['normalized_length'] }],
    },
};
