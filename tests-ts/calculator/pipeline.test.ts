import { describe, expect, it } from 'vitest';

import { createCalculatorEngine } from '../../resources/js/calculator/create-engine.ts';
import { STAGE1_DUMMY_DEFINITION } from '../../resources/js/calculator/definitions/stage1-dummy.ts';
import { CalculatorEngine, FormulaContractError } from '../../resources/js/calculator/engine.ts';
import { STAGE1_DUMMY_FORMULA } from '../../resources/js/calculator/formulas/stage1-dummy.ts';
import type { FormulaPlugin } from '../../resources/js/calculator/plugin.ts';
import { DefinitionRegistry, FormulaRegistry } from '../../resources/js/calculator/registry.ts';
import { STAGE1_DUMMY_GOLDEN_FIXTURES } from '../fixtures/golden/stage1-dummy.ts';

describe('definition to renderer pipeline', () => {
    it.each(STAGE1_DUMMY_GOLDEN_FIXTURES)('passes golden fixture $id', (fixture) => {
        expect(globalThis.document).toBeUndefined();
        const execution = createCalculatorEngine().calculate(fixture.calculatorKey, fixture.input, fixture.unitSystem);
        const expected = fixture.expectedMetrics[0];
        const metric = execution.result.metrics.find((candidate) => candidate.key === expected?.key);
        const rendered = execution.viewModel.sections
            .flatMap((section) => section.metrics)
            .find((candidate) => candidate.key === expected?.key);

        expect(execution.result.ok).toBe(true);
        expect(metric?.value).toBeCloseTo(expected?.siValue ?? Number.NaN, 12);
        expect(rendered).toMatchObject({
            value: expected?.displayValue,
            unit: expected?.displayUnit,
        });
        expect(execution.result.provenance.formula).toEqual(fixture.formula);
    });

    it('returns a renderer-safe error view model for invalid input', () => {
        const execution = createCalculatorEngine().calculate(
            'stage1_dummy_preview',
            { project_length: 'NaN' },
            'imperial',
        );
        expect(execution.result.ok).toBe(false);
        expect(execution.result.metrics).toEqual([]);
        expect(execution.viewModel.errors[0]).toMatchObject({ field: 'project_length', code: 'malformed' });
    });

    it('rejects non-finite formula output before it reaches the renderer', () => {
        const definition = {
            ...STAGE1_DUMMY_DEFINITION,
            formula: { key: 'invalid_output_fixture', version: '1.0.0' },
        };
        const invalidFormula: FormulaPlugin = {
            ...STAGE1_DUMMY_FORMULA,
            key: 'invalid_output_fixture',
            calculate(input, context) {
                const validResult = STAGE1_DUMMY_FORMULA.calculate(input, context);
                return {
                    ...validResult,
                    formula: { key: 'invalid_output_fixture', version: '1.0.0' },
                    provenance: {
                        ...validResult.provenance,
                        formula: { key: 'invalid_output_fixture', version: '1.0.0' },
                    },
                    metrics: validResult.metrics.map((metric) => ({ ...metric, value: Number.NaN })),
                };
            },
        };
        const definitions = new DefinitionRegistry();
        const formulas = new FormulaRegistry();
        definitions.register(definition);
        formulas.register(invalidFormula);

        expect(() =>
            new CalculatorEngine(definitions, formulas).calculate(
                definition.key,
                { project_length: '1 ft' },
                'imperial',
            ),
        ).toThrow(FormulaContractError);
    });
});
