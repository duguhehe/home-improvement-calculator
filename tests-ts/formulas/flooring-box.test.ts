import { describe, expect, it } from 'vitest';

import type { CalculationResult } from '../../resources/js/calculator/contracts.ts';
import { createCalculatorEngine } from '../../resources/js/calculator/create-engine.ts';
import {
    COVERAGE_PACKAGE_FORMULA_ID,
    FLOORING_BOX_DEFINITION_ID,
    FLOORING_BOX_METRICS,
} from '../../resources/js/calculator/flooring-box-identifiers.ts';
import { FLOORING_BOX_GOLDEN_FIXTURES } from '../fixtures/golden/flooring-box.ts';

function area(length: unknown, width: unknown, unit = 'ft') {
    return { length, width, unit };
}

function calculate(overrides: Readonly<Record<string, unknown>> = {}, unitSystem: 'imperial' | 'metric' = 'imperial') {
    const defaultUnit = unitSystem === 'imperial' ? 'ft' : 'm';
    const defaultCoverageUnit = unitSystem === 'imperial' ? 'ft2' : 'm2';
    return createCalculatorEngine().calculate(
        FLOORING_BOX_DEFINITION_ID,
        {
            included_areas: [
                area(
                    unitSystem === 'imperial' ? '10 ft' : '3.048',
                    unitSystem === 'imperial' ? '10 ft' : '3.048',
                    defaultUnit,
                ),
            ],
            excluded_areas: [],
            waste_percentage: '0',
            coverage_per_box: unitSystem === 'imperial' ? '25' : '2.322576',
            coverage_per_box_unit: defaultCoverageUnit,
            ...overrides,
        },
        unitSystem,
    );
}

function metric(result: CalculationResult, key: string): number {
    const found = result.metrics.find((candidate) => candidate.key === key);
    if (!found) {
        throw new Error(`Missing metric ${key}.`);
    }
    return found.value;
}

describe('coverage_package_v1', () => {
    it('calculates one room and exact whole-box coverage', () => {
        const execution = calculate();
        expect(execution.result.ok).toBe(true);
        expect(metric(execution.result, FLOORING_BOX_METRICS.netArea)).toBeCloseTo(9.290304, 12);
        expect(metric(execution.result, FLOORING_BOX_METRICS.boxCount)).toBe(4);
        expect(metric(execution.result, FLOORING_BOX_METRICS.purchasedCoverage)).toBeCloseTo(9.290304, 12);
    });

    it('combines multiple rooms and multiple exclusions', () => {
        const execution = calculate({
            included_areas: [area('10 ft', '12 ft'), area('8 ft', '10 ft')],
            excluded_areas: [area('2 ft', '5 ft'), area('1 ft', '4 ft')],
            waste_percentage: '10',
            coverage_per_box: '20',
        });
        expect(metric(execution.result, FLOORING_BOX_METRICS.netArea)).toBeCloseTo(17.27996544, 12);
        expect(metric(execution.result, FLOORING_BOX_METRICS.wasteAllowance)).toBeCloseTo(1.727996544, 12);
        expect(metric(execution.result, FLOORING_BOX_METRICS.boxCount)).toBe(11);
        expect(metric(execution.result, FLOORING_BOX_METRICS.expectedSurplus)).toBeCloseTo(3.15870336, 12);
    });

    it('subtracts one exclusion from one room', () => {
        const execution = calculate({ excluded_areas: [area('2 ft', '5 ft')] });
        expect(execution.result.ok).toBe(true);
        expect(metric(execution.result, FLOORING_BOX_METRICS.netArea)).toBeCloseTo(8.3612736, 12);
        expect(metric(execution.result, FLOORING_BOX_METRICS.boxCount)).toBe(4);
    });

    it('rounds up immediately above an exact package boundary', () => {
        const execution = calculate({ coverage_per_box: '24.99' });
        expect(metric(execution.result, FLOORING_BOX_METRICS.boxCount)).toBe(5);
        expect(metric(execution.result, FLOORING_BOX_METRICS.purchasedCoverage)).toBeGreaterThanOrEqual(
            metric(execution.result, FLOORING_BOX_METRICS.requiredCoverage),
        );
    });

    it('supports zero waste and a common positive waste value', () => {
        const zero = calculate();
        const positive = calculate({ waste_percentage: '10' });
        expect(metric(zero.result, FLOORING_BOX_METRICS.wasteAllowance)).toBe(0);
        expect(zero.result.warnings).toContainEqual(expect.objectContaining({ code: 'zero_waste_allowance' }));
        expect(metric(positive.result, FLOORING_BOX_METRICS.wasteAllowance)).toBeCloseTo(0.9290304, 12);
        expect(metric(positive.result, FLOORING_BOX_METRICS.requiredCoverage)).toBeCloseTo(10.2193344, 12);
    });

    it('produces physically equivalent Imperial and Metric results', () => {
        const imperial = FLOORING_BOX_GOLDEN_FIXTURES[0];
        const metricFixture = FLOORING_BOX_GOLDEN_FIXTURES[1];
        if (!imperial || !metricFixture) {
            throw new Error('Missing equivalence fixtures.');
        }
        const engine = createCalculatorEngine();
        const left = engine.calculate(imperial.calculatorKey, imperial.input, imperial.unitSystem).result;
        const right = engine.calculate(
            metricFixture.calculatorKey,
            metricFixture.input,
            metricFixture.unitSystem,
        ).result;
        for (const key of [
            FLOORING_BOX_METRICS.netArea,
            FLOORING_BOX_METRICS.requiredCoverage,
            FLOORING_BOX_METRICS.boxCount,
            FLOORING_BOX_METRICS.purchasedCoverage,
        ]) {
            expect(metric(left, key)).toBeCloseTo(metric(right, key), 12);
        }
    });

    it('uses integer minor units for optional price and shopping-list cost', () => {
        const execution = calculate({ price_per_box: '19.99', currency: 'USD' });
        expect(metric(execution.result, FLOORING_BOX_METRICS.totalCost)).toBe(7_996);
        expect(execution.result.shoppingList).toEqual([
            expect.objectContaining({
                key: 'flooring_boxes',
                packageCount: 4,
                estimatedCost: { currency: 'USD', minorUnits: 7_996 },
            }),
        ]);
        const renderedCost = execution.viewModel.sections
            .flatMap((section) => section.metrics)
            .find((candidate) => candidate.key === FLOORING_BOX_METRICS.totalCost);
        expect(renderedCost?.value).toContain('79.96');
        expect(renderedCost?.value).toContain('USD');
    });

    it('omits cost without inventing a price', () => {
        const execution = calculate();
        expect(execution.result.metrics.some((item) => item.key === FLOORING_BOX_METRICS.totalCost)).toBe(false);
        expect(execution.result.shoppingList[0]?.estimatedCost).toBeUndefined();
        expect(execution.viewModel.sections.some((section) => section.key === 'cost_summary')).toBe(false);
    });

    it('requires a currency with price and rejects excess minor-unit precision', () => {
        expect(calculate({ price_per_box: '19.99' }).result.errors[0]).toMatchObject({
            field: 'currency',
            code: 'currency_required_for_price',
        });
        expect(calculate({ price_per_box: '19.999', currency: 'USD' }).result.errors[0]).toMatchObject({
            field: 'price_per_box',
            code: 'invalid_price_precision',
        });
    });

    it('rejects zero, negative, malformed, NaN, and infinite coverage', () => {
        for (const invalid of ['0', '-1', 'abc', Number.NaN, Number.POSITIVE_INFINITY]) {
            const result = calculate({ coverage_per_box: invalid }).result;
            expect(result.ok).toBe(false);
            expect(result.errors[0]?.field).toBe('coverage_per_box');
        }
    });

    it('rejects empty, zero, negative, malformed, ambiguous, and unsafe room dimensions', () => {
        const invalidDimensions: readonly unknown[] = ['', '0 ft', '-1 ft', 'abc', '10', '4000 ft'];
        for (const invalid of invalidDimensions) {
            const result = calculate({ included_areas: [area(invalid, '10 ft')] }).result;
            expect(result.ok).toBe(false);
            expect(result.errors[0]?.field).toContain('included_areas.0.length');
        }
    });

    it('rejects missing included areas and too many included or excluded areas', () => {
        expect(calculate({ included_areas: [] }).result.errors[0]).toMatchObject({
            field: 'included_areas',
            code: 'area_count',
        });
        expect(calculate({ included_areas: Array.from({ length: 21 }, () => area('1 ft', '1 ft')) }).result.ok).toBe(
            false,
        );
        expect(calculate({ excluded_areas: Array.from({ length: 21 }, () => area('1 ft', '1 ft')) }).result.ok).toBe(
            false,
        );
    });

    it('rejects an entirely empty submission with field-associated errors', () => {
        const result = createCalculatorEngine().calculate(FLOORING_BOX_DEFINITION_ID, {}, 'imperial').result;
        expect(result.ok).toBe(false);
        expect(result.errors.map((error) => error.field)).toEqual(
            expect.arrayContaining(['included_areas', 'waste_percentage', 'coverage_per_box']),
        );
    });

    it('rejects exclusions that make net area zero, negative, or excessive', () => {
        for (const exclusion of [area('10 ft', '10 ft'), area('11 ft', '10 ft')]) {
            const result = calculate({ excluded_areas: [exclusion] }).result;
            expect(result.ok).toBe(false);
            expect(result.errors[0]?.field).toBe('excluded_areas');
        }
    });

    it('rejects negative, excessive, malformed, NaN, and infinite waste', () => {
        for (const invalid of ['-1', '101', 'abc', Number.NaN, Number.POSITIVE_INFINITY]) {
            const result = calculate({ waste_percentage: invalid }).result;
            expect(result.ok).toBe(false);
            expect(result.errors[0]?.field).toBe('waste_percentage');
        }
    });

    it('rejects negative and malformed prices and invalid currency identifiers', () => {
        expect(calculate({ price_per_box: '-1', currency: 'USD' }).result.ok).toBe(false);
        expect(calculate({ price_per_box: '12x', currency: 'USD' }).result.ok).toBe(false);
        expect(calculate({ price_per_box: '12.00', currency: 'US' }).result.errors[0]).toMatchObject({
            field: 'currency',
            code: 'invalid_currency',
        });
    });

    it('passes every Flooring Box golden fixture through definition, normalization, formula, and renderer', () => {
        expect(globalThis.document).toBeUndefined();
        const engine = createCalculatorEngine();
        for (const fixture of FLOORING_BOX_GOLDEN_FIXTURES) {
            const execution = engine.calculate(fixture.calculatorKey, fixture.input, fixture.unitSystem);
            expect(execution.result.ok).toBe(true);
            expect(execution.result.formula).toEqual({ key: COVERAGE_PACKAGE_FORMULA_ID, version: '1.0.0' });
            expect(execution.viewModel.ok).toBe(true);
            expect(execution.result.shoppingList).toHaveLength(1);
        }
    });

    it('keeps package count integral and purchased coverage above required coverage across a range', () => {
        for (let roomLength = 1; roomLength <= 50; roomLength += 1) {
            const execution = calculate({
                included_areas: [area(`${roomLength} ft`, '7 ft')],
                waste_percentage: '13.5',
                coverage_per_box: '18.73',
            });
            const boxes = metric(execution.result, FLOORING_BOX_METRICS.boxCount);
            expect(Number.isInteger(boxes)).toBe(true);
            expect(metric(execution.result, FLOORING_BOX_METRICS.purchasedCoverage)).toBeGreaterThanOrEqual(
                metric(execution.result, FLOORING_BOX_METRICS.requiredCoverage),
            );
        }
    });
});
