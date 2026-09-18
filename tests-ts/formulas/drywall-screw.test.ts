import { describe, expect, it } from 'vitest';

import type { CalculationResult } from '../../resources/js/calculator/contracts.ts';
import { createCalculatorEngine } from '../../resources/js/calculator/create-engine.ts';
import {
    DRYWALL_SCREW_DEFINITION_ID,
    DRYWALL_SCREW_METRICS,
    FASTENER_GRID_FORMULA_ID,
} from '../../resources/js/calculator/drywall-screw-identifiers.ts';
import {
    CUSTOM_CEILING_RULE_REF,
    CUSTOM_WALL_RULE_REF,
    USG_CEILING_RULE_REF,
    USG_WALL_RULE_REF,
} from '../../resources/js/calculator/rules/drywall-fastening.ts';
import { DRYWALL_SCREW_GOLDEN_FIXTURES } from '../fixtures/golden/drywall-screw.ts';

const area = (length: unknown, width: unknown, unit = 'ft') => ({ length, width, unit });

function baseInput(): Record<string, unknown> {
    return {
        installation_type: 'wall',
        surface_mode: 'dimensions',
        wall_areas: [area('8 ft', '12 ft')],
        wall_openings: [],
        sheet_length: '96',
        sheet_length_unit: 'in',
        sheet_width: '48',
        sheet_width_unit: 'in',
        sheet_thickness: '0.5',
        framing_type: 'wood',
        assembly_type: 'standard_nonrated',
        layers: '1',
        wall_rule: USG_WALL_RULE_REF.key,
        wall_framing_spacing: '16',
        wall_framing_spacing_unit: 'in',
        allowance_percentage: '0',
    };
}

function calculate(overrides: Readonly<Record<string, unknown>> = {}, unitSystem: 'imperial' | 'metric' = 'imperial') {
    return createCalculatorEngine().calculate(
        DRYWALL_SCREW_DEFINITION_ID,
        { ...baseInput(), ...overrides },
        unitSystem,
    );
}

function metric(result: CalculationResult, key: string): number {
    const found = result.metrics.find((candidate) => candidate.key === key);
    if (!found) throw new Error(`Missing metric ${key}.`);
    return found.value;
}

describe('fastener_grid_v1', () => {
    it('uses distinct sourced wall and ceiling presets', () => {
        const wall = calculate().result;
        const ceiling = calculate({
            installation_type: 'ceiling',
            ceiling_areas: [area('8 ft', '12 ft')],
            ceiling_openings: [],
            ceiling_rule: USG_CEILING_RULE_REF.key,
            ceiling_framing_spacing: '16',
            ceiling_framing_spacing_unit: 'in',
        }).result;
        expect(metric(wall, DRYWALL_SCREW_METRICS.requiredScrews)).toBe(84);
        expect(metric(ceiling, DRYWALL_SCREW_METRICS.requiredScrews)).toBe(108);
        expect(wall.provenance.rules[0]).toMatchObject({
            key: USG_WALL_RULE_REF.key,
            version: '1.0.0',
            publisher: 'USG Corporation',
        });
        expect(ceiling.provenance.rules[0]).toMatchObject({ key: USG_CEILING_RULE_REF.key });
    });

    it('calculates wall and ceiling separately in combined mode and preserves both sources', () => {
        const result = calculate({
            installation_type: 'combined',
            wall_areas: [area('8 ft', '8 ft')],
            ceiling_areas: [area('8 ft', '8 ft')],
            ceiling_openings: [],
            ceiling_rule: USG_CEILING_RULE_REF.key,
            ceiling_framing_spacing: '16',
            ceiling_framing_spacing_unit: 'in',
        }).result;
        expect(metric(result, DRYWALL_SCREW_METRICS.requiredScrews)).toBe(128);
        expect(result.provenance.rules.map((rule) => rule.key)).toEqual([
            USG_WALL_RULE_REF.key,
            USG_CEILING_RULE_REF.key,
        ]);
        expect(result.steps.some((step) => step.startsWith('Wall:'))).toBe(true);
        expect(result.steps.some((step) => step.startsWith('Ceiling:'))).toBe(true);
    });

    it('retains both panel-edge rows across modeled long and short shared joints', () => {
        const result = calculate({ wall_areas: [area('16 ft', '8 ft')] }).result;
        expect(metric(result, DRYWALL_SCREW_METRICS.estimatedSheets)).toBe(4);
        expect(metric(result, DRYWALL_SCREW_METRICS.edgeFasteners)).toBe(72);
        expect(metric(result, DRYWALL_SCREW_METRICS.fieldFasteners)).toBe(40);
        expect(metric(result, DRYWALL_SCREW_METRICS.sharedEdgeAdjustment)).toBe(0);
        expect(metric(result, DRYWALL_SCREW_METRICS.requiredScrews)).toBe(112);
        expect(result.steps).toContainEqual(expect.stringContaining('4 modeled sheet joint(s)'));
        expect(result.steps).toContainEqual(expect.stringContaining('adjacent panels retain separate edge rows'));
    });

    it('supports standard and nonstandard sheet dimensions through the same grid model', () => {
        const standard = calculate().result;
        const nonstandard = calculate({
            wall_areas: [area('10 ft', '5 ft')],
            sheet_length: '100',
            sheet_width: '50',
            wall_rule: CUSTOM_WALL_RULE_REF.key,
            wall_framing_spacing: '10',
            wall_field_spacing: '10',
            wall_field_spacing_unit: 'in',
            wall_edge_spacing: '10',
            wall_edge_spacing_unit: 'in',
        }).result;
        expect(metric(standard, DRYWALL_SCREW_METRICS.estimatedSheets)).toBe(3);
        expect(metric(nonstandard, DRYWALL_SCREW_METRICS.estimatedSheets)).toBe(2);
        expect(metric(nonstandard, DRYWALL_SCREW_METRICS.requiredScrews)).toBe(132);
    });

    it('changes framing, field, and edge spacing independently under custom rules', () => {
        const custom = {
            wall_rule: CUSTOM_WALL_RULE_REF.key,
            wall_field_spacing: '16',
            wall_field_spacing_unit: 'in',
            wall_edge_spacing: '16',
            wall_edge_spacing_unit: 'in',
        };
        const baseline = calculate(custom).result;
        const framing = calculate({ ...custom, wall_framing_spacing: '12' }).result;
        const twelveInchField = calculate({ ...custom, wall_field_spacing: '12' }).result;
        const field = calculate({ ...custom, wall_field_spacing: '8' }).result;
        const edge = calculate({ ...custom, wall_edge_spacing: '8' }).result;
        expect(metric(framing, DRYWALL_SCREW_METRICS.requiredScrews)).toBeGreaterThan(
            metric(baseline, DRYWALL_SCREW_METRICS.requiredScrews),
        );
        expect(metric(field, DRYWALL_SCREW_METRICS.fieldFasteners)).toBeGreaterThan(
            metric(baseline, DRYWALL_SCREW_METRICS.fieldFasteners),
        );
        expect(metric(edge, DRYWALL_SCREW_METRICS.edgeFasteners)).toBeGreaterThan(
            metric(baseline, DRYWALL_SCREW_METRICS.edgeFasteners),
        );
        expect(twelveInchField.steps).toContainEqual(expect.stringContaining('field 0.3048 m'));
    });

    it('multiplies the complete custom grid by whole layer count', () => {
        const one = calculate({
            wall_areas: [area('8 ft', '8 ft')],
            wall_rule: CUSTOM_WALL_RULE_REF.key,
            wall_field_spacing: '16',
            wall_field_spacing_unit: 'in',
            wall_edge_spacing: '16',
            wall_edge_spacing_unit: 'in',
        }).result;
        const two = calculate({
            wall_areas: [area('8 ft', '8 ft')],
            layers: '2',
            wall_rule: CUSTOM_WALL_RULE_REF.key,
            wall_field_spacing: '16',
            wall_field_spacing_unit: 'in',
            wall_edge_spacing: '16',
            wall_edge_spacing_unit: 'in',
        }).result;
        expect(metric(two, DRYWALL_SCREW_METRICS.requiredScrews)).toBe(
            2 * metric(one, DRYWALL_SCREW_METRICS.requiredScrews),
        );
    });

    it('subtracts one or multiple openings and never permits zero net surface', () => {
        const one = calculate({
            wall_areas: [area('8 ft', '16 ft')],
            wall_openings: [area('4 ft', '4 ft')],
        }).result;
        const multiple = calculate({
            wall_areas: [area('8 ft', '16 ft')],
            wall_openings: [area('4 ft', '4 ft'), area('4 ft', '4 ft')],
        }).result;
        expect(metric(one, DRYWALL_SCREW_METRICS.netArea)).toBeCloseTo(112 * 0.09290304, 12);
        expect(metric(multiple, DRYWALL_SCREW_METRICS.netArea)).toBeCloseTo(96 * 0.09290304, 12);
        expect(
            calculate({ wall_areas: [area('8 ft', '8 ft')], wall_openings: [area('8 ft', '8 ft')] }).result.errors[0],
        ).toMatchObject({ field: 'wall_openings', code: 'net_surface_not_positive' });
    });

    it('uses an explicit total-area policy without pretending adjacency is known', () => {
        const result = calculate({
            surface_mode: 'total_area',
            wall_areas: undefined,
            wall_openings: undefined,
            wall_total_area: '100',
            wall_total_area_unit: 'ft2',
            wall_openings_area: '4',
            wall_openings_area_unit: 'ft2',
        }).result;
        expect(result.ok).toBe(true);
        expect(metric(result, DRYWALL_SCREW_METRICS.sharedEdgeAdjustment)).toBe(0);
        expect(result.warnings).toContainEqual(expect.objectContaining({ code: 'total_area_layout_estimate' }));
    });

    it('rounds exact and just-over package boundaries to sufficient whole packages', () => {
        const exact = calculate({ screws_per_package: '84' }).result;
        const rounded = calculate({ screws_per_package: '83' }).result;
        expect(metric(exact, DRYWALL_SCREW_METRICS.packageCount)).toBe(1);
        expect(metric(rounded, DRYWALL_SCREW_METRICS.packageCount)).toBe(2);
        expect(rounded.shoppingList[0]?.purchaseQuantity).toBeGreaterThanOrEqual(
            rounded.shoppingList[0]?.requiredQuantity ?? Number.POSITIVE_INFINITY,
        );
    });

    it('omits package count and price when optional purchase inputs are absent', () => {
        const result = calculate().result;
        expect(result.metrics.some((item) => item.key === DRYWALL_SCREW_METRICS.packageCount)).toBe(false);
        expect(result.metrics.some((item) => item.key === DRYWALL_SCREW_METRICS.totalCost)).toBe(false);
        expect(result.shoppingList[0]?.packageCount).toBeUndefined();
        expect(result.shoppingList[0]?.estimatedCost).toBeUndefined();
    });

    it('uses integer minor units for optional cost', () => {
        const result = calculate({ screws_per_package: '84', package_price: '19.99', currency: 'USD' }).result;
        expect(metric(result, DRYWALL_SCREW_METRICS.totalCost)).toBe(1_999);
        expect(result.shoppingList[0]?.estimatedCost).toEqual({ currency: 'USD', minorUnits: 1_999 });
    });

    it('keeps Imperial and Metric fixtures physically equivalent', () => {
        const [imperial, metricFixture] = DRYWALL_SCREW_GOLDEN_FIXTURES;
        if (!imperial || !metricFixture) throw new Error('Equivalence fixtures are missing.');
        const engine = createCalculatorEngine();
        const left = engine.calculate(imperial.calculatorKey, imperial.input, imperial.unitSystem).result;
        const right = engine.calculate(
            metricFixture.calculatorKey,
            metricFixture.input,
            metricFixture.unitSystem,
        ).result;
        for (const key of [
            DRYWALL_SCREW_METRICS.netArea,
            DRYWALL_SCREW_METRICS.estimatedSheets,
            DRYWALL_SCREW_METRICS.edgeFasteners,
            DRYWALL_SCREW_METRICS.fieldFasteners,
            DRYWALL_SCREW_METRICS.sharedEdgeAdjustment,
            DRYWALL_SCREW_METRICS.requiredScrews,
        ]) {
            expect(metric(left, key)).toBeCloseTo(metric(right, key), 12);
        }
    });

    it('rejects no-framing-line geometry and incompatible sourced-rule combinations', () => {
        expect(calculate({ sheet_width: '12', wall_framing_spacing: '16' }).result.errors[0]).toMatchObject({
            field: 'wall_framing_spacing',
            code: 'no_framing_lines',
        });
        expect(calculate({ framing_type: 'steel' }).result.errors[0]).toMatchObject({
            field: 'framing_type',
            code: 'rule_framing_mismatch',
        });
        expect(calculate({ layers: '2' }).result.errors[0]).toMatchObject({
            field: 'layers',
            code: 'rule_layer_mismatch',
        });
        expect(calculate({ assembly_type: 'special_or_tested' }).result.errors[0]).toMatchObject({
            field: 'assembly_type',
            code: 'unsupported_special_assembly',
        });
    });

    it('does not silently use a wall rule for a ceiling', () => {
        const result = calculate({
            installation_type: 'ceiling',
            ceiling_areas: [area('8 ft', '8 ft')],
            ceiling_openings: [],
            ceiling_rule: USG_WALL_RULE_REF.key,
            ceiling_framing_spacing: '16',
            ceiling_framing_spacing_unit: 'in',
        }).result;
        expect(result.ok).toBe(false);
        expect(result.errors[0]).toMatchObject({ field: 'ceiling_rule', code: 'invalid_option' });
    });

    it('supports separately marked custom wall and ceiling rules', () => {
        const result = calculate({
            installation_type: 'combined',
            wall_areas: [area('8 ft', '8 ft')],
            ceiling_areas: [area('8 ft', '8 ft')],
            ceiling_openings: [],
            wall_rule: CUSTOM_WALL_RULE_REF.key,
            ceiling_rule: CUSTOM_CEILING_RULE_REF.key,
            wall_field_spacing: '16',
            wall_field_spacing_unit: 'in',
            wall_edge_spacing: '16',
            wall_edge_spacing_unit: 'in',
            ceiling_framing_spacing: '16',
            ceiling_framing_spacing_unit: 'in',
            ceiling_field_spacing: '12',
            ceiling_field_spacing_unit: 'in',
            ceiling_edge_spacing: '12',
            ceiling_edge_spacing_unit: 'in',
        }).result;
        expect(result.ok).toBe(true);
        expect(result.provenance.rules.every((rule) => rule.sourceType === 'user_input')).toBe(true);
        expect(result.warnings).toContainEqual(expect.objectContaining({ code: 'custom_rule_unverified' }));
    });

    it('rejects empty, malformed, ambiguous, zero, negative, non-finite, and unsafe inputs', () => {
        expect(createCalculatorEngine().calculate(DRYWALL_SCREW_DEFINITION_ID, {}, 'imperial').result.ok).toBe(false);
        for (const invalid of ['', '8', '0 ft', '-1 ft', 'abc', '4000 ft', Number.NaN, Number.POSITIVE_INFINITY]) {
            const result = calculate({ wall_areas: [area(invalid, '12 ft')] }).result;
            expect(result.ok).toBe(false);
            expect(result.errors[0]?.field).toContain('wall_areas.0.length');
        }
        for (const invalid of ['0', '-1', '6', '1.5', Number.NaN, Number.POSITIVE_INFINITY]) {
            expect(calculate({ layers: invalid }).result.ok).toBe(false);
        }
        for (const invalid of ['0', '-1', '1.5', Number.NaN, Number.POSITIVE_INFINITY]) {
            expect(calculate({ screws_per_package: invalid }).result.ok).toBe(false);
        }
        expect(calculate({ package_price: '-1', screws_per_package: '70', currency: 'USD' }).result.ok).toBe(false);
        expect(calculate({ package_price: '19.999', screws_per_package: '70', currency: 'USD' }).result.ok).toBe(false);
    });

    it('rejects zero, negative, NaN, Infinity, and unsafe sheet or spacing values', () => {
        for (const field of ['sheet_length', 'sheet_width', 'wall_framing_spacing'] as const) {
            for (const invalid of ['0', '-1', Number.NaN, Number.POSITIVE_INFINITY, '100001']) {
                const result = calculate({ [field]: invalid }).result;
                expect(result.ok).toBe(false);
                expect(result.errors[0]?.field).toBe(field);
            }
        }
        const custom = {
            wall_rule: CUSTOM_WALL_RULE_REF.key,
            wall_field_spacing: '16',
            wall_field_spacing_unit: 'in',
            wall_edge_spacing: '16',
            wall_edge_spacing_unit: 'in',
        };
        for (const field of ['wall_field_spacing', 'wall_edge_spacing'] as const) {
            for (const invalid of ['0', '-1', Number.NaN, Number.POSITIVE_INFINITY]) {
                const result = calculate({ ...custom, [field]: invalid }).result;
                expect(result.ok).toBe(false);
                expect(result.errors[0]?.field).toBe(field);
            }
        }
        for (const invalid of ['-1', '101', Number.NaN, Number.POSITIVE_INFINITY]) {
            const result = calculate({ allowance_percentage: invalid }).result;
            expect(result.ok).toBe(false);
            expect(result.errors[0]?.field).toBe('allowance_percentage');
        }
    });

    it('requires relevant surfaces, spacing, package, price, and currency combinations', () => {
        expect(calculate({ wall_areas: [] }).result.errors[0]).toMatchObject({ field: 'wall_areas' });
        expect(calculate({ wall_framing_spacing: '' }).result.errors[0]).toMatchObject({
            field: 'wall_framing_spacing',
        });
        expect(calculate({ wall_rule: CUSTOM_WALL_RULE_REF.key }).result.errors[0]).toMatchObject({
            field: 'wall_field_spacing',
        });
        expect(calculate({ package_price: '19.99', currency: 'USD' }).result.errors[0]).toMatchObject({
            field: 'screws_per_package',
        });
        expect(calculate({ screws_per_package: '70', package_price: '19.99' }).result.errors[0]).toMatchObject({
            field: 'currency',
        });
    });

    it('passes every golden fixture through definition, normalization, rule validation, formula, and renderer without DOM', () => {
        expect(globalThis.document).toBeUndefined();
        const engine = createCalculatorEngine();
        for (const fixture of DRYWALL_SCREW_GOLDEN_FIXTURES) {
            const execution = engine.calculate(fixture.calculatorKey, fixture.input, fixture.unitSystem);
            expect(execution.result.ok).toBe(true);
            expect(execution.result.formula).toEqual({ key: FASTENER_GRID_FORMULA_ID, version: '1.0.0' });
            expect(execution.viewModel.ok).toBe(true);
            expect(execution.viewModel.ruleProvenance.length).toBeGreaterThan(0);
            expect(execution.result.warnings).toContainEqual(expect.objectContaining({ code: 'estimate_only' }));
        }
    });
});
