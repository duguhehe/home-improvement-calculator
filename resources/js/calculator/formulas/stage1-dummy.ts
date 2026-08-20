import type { CalculationResult } from '../contracts.ts';
import type { FormulaPlugin } from '../plugin.ts';

export const STAGE1_DUMMY_FORMULA: FormulaPlugin = {
    key: 'stage1_dummy_passthrough',
    version: '1.0.0',
    sourceFile: 'resources/js/calculator/formulas/stage1-dummy.ts',
    inputKeys: ['project_length'],
    outputMetricKeys: ['normalized_length'],
    calculate(input, context): CalculationResult {
        const length = input.project_length;
        if (typeof length !== 'number' || !Number.isFinite(length)) {
            throw new TypeError('The dummy plugin requires a finite normalized project length.');
        }

        return {
            ok: true,
            calculatorKey: context.calculatorKey,
            formula: { key: 'stage1_dummy_passthrough', version: '1.0.0' },
            unitSystem: context.unitSystem,
            metrics: [
                {
                    key: 'normalized_length',
                    label: 'Normalized length',
                    value: length,
                    unit: 'm',
                    displayUnits: { imperial: 'ft', metric: 'm' },
                    precision: 'length_practical',
                },
            ],
            shoppingList: [],
            steps: [
                'Parse the input.',
                'Normalize the physical value to SI metres.',
                'Render in the selected unit system.',
            ],
            assumptions: ['This development fixture demonstrates infrastructure only; it is not a project estimate.'],
            warnings: [],
            errors: [],
            provenance: {
                formula: { key: 'stage1_dummy_passthrough', version: '1.0.0' },
                rules: [],
                materials: [],
            },
        };
    },
};
