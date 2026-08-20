import { describe, expect, it } from 'vitest';

import { STAGE1_DUMMY_DEFINITION } from '../../resources/js/calculator/definitions/stage1-dummy.ts';
import type { CalculatorDefinition } from '../../resources/js/calculator/definition.ts';
import {
    isWithinSafeRange,
    normalizeCalculatorInput,
    parseFiniteDecimal,
} from '../../resources/js/calculator/validation.ts';

describe('calculator input validation', () => {
    it.each([
        ['0', 0],
        ['-1.25', -1.25],
        ['.5', 0.5],
        [12.5, 12.5],
    ])('parses the finite decimal %p', (input, expected) => {
        expect(parseFiniteDecimal(input)).toBe(expected);
    });

    it.each(['', ' ', 'NaN', 'Infinity', '-Infinity', '1,000', '0x10', '1e3', Number.NaN, Number.POSITIVE_INFINITY])(
        'rejects invalid numeric state %p',
        (input) => {
            expect(parseFiniteDecimal(input)).toBeNull();
        },
    );

    it('treats inclusive safe-range boundaries explicitly', () => {
        expect(isWithinSafeRange(0.001, { min: 0.001, max: 1_000 })).toBe(true);
        expect(isWithinSafeRange(1_000, { min: 0.001, max: 1_000 })).toBe(true);
        expect(isWithinSafeRange(0, { min: 0.001, max: 1_000 })).toBe(false);
        expect(isWithinSafeRange(-1, { min: 0.001, max: 1_000 })).toBe(false);
        expect(isWithinSafeRange(Number.NaN, { min: 0, max: 1 })).toBe(false);
    });

    it('normalizes Imperial and Metric inputs to the same SI value', () => {
        const imperial = normalizeCalculatorInput(
            STAGE1_DUMMY_DEFINITION,
            { project_length: '12 ft 6 in' },
            'imperial',
        );
        const metric = normalizeCalculatorInput(
            STAGE1_DUMMY_DEFINITION,
            { project_length: '3.81', project_length_unit: 'm' },
            'metric',
        );
        expect(imperial).toEqual({ ok: true, value: { project_length: 3.81 }, errors: [] });
        expect(metric).toEqual({ ok: true, value: { project_length: 3.81 }, errors: [] });
    });

    it.each([
        [{}, 'required'],
        [{ project_length: '0 ft' }, 'out_of_range'],
        [{ project_length: '-1 ft' }, 'negative'],
        [{ project_length: 'Infinity' }, 'malformed'],
        [{ project_length: '1001', project_length_unit: 'm' }, 'out_of_range'],
    ])('returns field errors instead of throwing for %p', (input, code) => {
        const unitSystem = 'project_length_unit' in input ? 'metric' : 'imperial';
        const result = normalizeCalculatorInput(STAGE1_DUMMY_DEFINITION, input, unitSystem);
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.errors[0]?.code).toBe(code);
        }
    });

    it('turns conversion overflow into a defined unsafe-number field error', () => {
        const definition: CalculatorDefinition = {
            ...STAGE1_DUMMY_DEFINITION,
            fields: [
                {
                    key: 'project_length',
                    kind: 'measurement',
                    label: 'Project mass',
                    description: 'Overflow fixture.',
                    required: true,
                    quantity: 'mass',
                    safeRangeSi: { min: 0, max: Number.MAX_VALUE },
                    units: { imperial: ['us_ton'], metric: ['kg'] },
                    defaultUnit: { imperial: 'us_ton', metric: 'kg' },
                    precision: 'whole_item_up',
                    inputMode: 'decimal',
                },
            ],
        };

        const result = normalizeCalculatorInput(
            definition,
            { project_length: Number.MAX_VALUE, project_length_unit: 'us_ton' },
            'imperial',
        );
        expect(result).toMatchObject({
            ok: false,
            errors: [{ field: 'project_length', code: 'unsafe_number' }],
        });
    });
});
