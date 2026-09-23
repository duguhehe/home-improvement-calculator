import { describe, expect, it } from 'vitest';

import { validateCalculatorCatalog } from '../../resources/js/calculator/catalog-validator.ts';
import { createCalculatorEngineFor } from '../../resources/js/calculator/create-engine.ts';
import { PAVER_BASE_DEFINITION } from '../../resources/js/calculator/definitions/paver-base.ts';
import { LAYER_VOLUME_FORMULA } from '../../resources/js/calculator/formulas/layer-volume-v1.ts';
import {
    PAVER_BASE_METRICS,
    PAVER_BASE_VISUALIZATION_ID,
} from '../../resources/js/calculator/paver-base-identifiers.ts';
import {
    BELGARD_BASE_REFERENCE_REF,
    BELGARD_BEDDING_REFERENCE_REF,
    CUSTOM_BASE_RULE_REF,
} from '../../resources/js/calculator/rules/paver-layers.ts';

const engine = createCalculatorEngineFor(PAVER_BASE_DEFINITION, LAYER_VOLUME_FORMULA);
const area = (length: string, width: string, unit: 'ft' | 'm' = 'ft') => ({ length, width, unit });
const base = (overrides: Readonly<Record<string, unknown>> = {}) => ({
    key: 'aggregate_base',
    enabled: true,
    material_label: 'Aggregate base',
    rule_key: BELGARD_BASE_REFERENCE_REF.key,
    depth_confirmed: true,
    compacted_depth: '4',
    compacted_depth_unit: 'in',
    loose_volume_multiplier: '1',
    waste_percentage: '0',
    purchase_method: 'none',
    ...overrides,
});
const bedding = (overrides: Readonly<Record<string, unknown>> = {}) => ({
    key: 'bedding_layer',
    enabled: true,
    material_label: 'Bedding sand',
    rule_key: BELGARD_BEDDING_REFERENCE_REF.key,
    depth_confirmed: true,
    compacted_depth: '1',
    compacted_depth_unit: 'in',
    loose_volume_multiplier: '1',
    waste_percentage: '0',
    purchase_method: 'none',
    ...overrides,
});
const disabledBase = { key: 'aggregate_base', enabled: false, material_label: 'Aggregate base' };
const disabledBedding = { key: 'bedding_layer', enabled: false, material_label: 'Bedding sand' };
const raw = (overrides: Readonly<Record<string, unknown>> = {}) => ({
    project_type: 'patio',
    included_areas: [area('10 ft', '10 ft')],
    excluded_areas: [],
    layers: [base(), bedding()],
    ...overrides,
});
const calculate = (input: Readonly<Record<string, unknown>> = raw(), unitSystem: 'imperial' | 'metric' = 'imperial') =>
    engine.calculate('paver_base', input, unitSystem);
const metric = (execution: ReturnType<typeof calculate>, key: string) =>
    execution.result.metrics.find((candidate) => candidate.key === key)?.value;

describe('layer_volume_v1', () => {
    it('calculates a rectangle and keeps compacted, loose, and purchase volumes separate', () => {
        const execution = calculate(
            raw({ layers: [base({ loose_volume_multiplier: '1.15', waste_percentage: '10' }), disabledBedding] }),
        );
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.compactedVolume)).toBeCloseTo(0.9438948864, 12);
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.looseVolume)).toBeCloseTo(1.08547911936, 12);
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.purchaseVolume)).toBeCloseTo(1.194027031296, 12);
    });

    it('adds multiple included areas', () => {
        expect(
            metric(
                calculate(raw({ included_areas: [area('10 ft', '10 ft'), area('5 ft', '4 ft')] })),
                PAVER_BASE_METRICS.netArea,
            ),
        ).toBeCloseTo(11.1483648, 12);
    });

    it('subtracts one and multiple exclusions', () => {
        const one = calculate(raw({ excluded_areas: [area('2 ft', '5 ft')] }));
        const many = calculate(raw({ excluded_areas: [area('2 ft', '5 ft'), area('1 ft', '5 ft')] }));
        expect(metric(one, PAVER_BASE_METRICS.netArea)).toBeCloseTo(8.3612736, 12);
        expect(metric(many, PAVER_BASE_METRICS.netArea)).toBeCloseTo(7.8967584, 12);
    });

    it('supports aggregate base only and bedding only', () => {
        const baseOnly = calculate(raw({ layers: [base(), disabledBedding] }));
        const beddingOnly = calculate(raw({ layers: [disabledBase, bedding()] }));
        expect(metric(baseOnly, PAVER_BASE_METRICS.beddingLayer.compactedVolume)).toBeUndefined();
        expect(metric(beddingOnly, PAVER_BASE_METRICS.aggregateBase.compactedVolume)).toBeUndefined();
    });

    it('keeps base and bedding as separate shopping-list materials', () => {
        const execution = calculate();
        expect(execution.result.shoppingList.map((item) => item.key)).toEqual([
            'paver_base_aggregate_base',
            'paver_base_bedding_layer',
        ]);
    });

    it('warns when a 1.00 loose-volume multiplier adds no allowance', () => {
        expect(
            calculate().result.warnings.filter((warning) => warning.code === 'no_loose_volume_allowance'),
        ).toHaveLength(2);
    });

    it('applies waste after the loose-volume multiplier', () => {
        const execution = calculate(
            raw({ layers: [base({ loose_volume_multiplier: '1.2', waste_percentage: '25' }), disabledBedding] }),
        );
        const compacted = metric(execution, PAVER_BASE_METRICS.aggregateBase.compactedVolume) as number;
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.purchaseVolume)).toBeCloseTo(
            compacted * 1.2 * 1.25,
            12,
        );
    });

    it('omits mass when density is absent', () => {
        const execution = calculate();
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.purchaseMass)).toBeUndefined();
        expect(JSON.stringify(execution.result.shoppingList)).not.toContain('kg');
    });

    it('converts valid purchase bulk density to mass', () => {
        const execution = calculate(
            raw({
                layers: [
                    base({
                        purchase_bulk_density: '100',
                        purchase_bulk_density_unit: 'lb_ft3',
                        density_basis: 'purchase_loose_bulk',
                        purchase_method: 'bulk_mass',
                    }),
                    disabledBedding,
                ],
            }),
        );
        expect(execution.result.ok).toBe(true);
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.purchaseMass)).toBeCloseTo(1511.974566666667, 9);
    });

    it('rejects an unknown density basis', () => {
        const execution = calculate(
            raw({
                layers: [
                    base({
                        purchase_bulk_density: '100',
                        purchase_bulk_density_unit: 'lb_ft3',
                        density_basis: 'compacted',
                        purchase_method: 'bulk_mass',
                    }),
                    disabledBedding,
                ],
            }),
        );
        expect(execution.result.ok).toBe(false);
        expect(execution.result.errors.some((error) => error.code === 'invalid_density_basis')).toBe(true);
    });

    it('calculates bulk-volume cost using the selected pricing unit', () => {
        const execution = calculate(
            raw({
                layers: [
                    base({ purchase_method: 'bulk_volume', unit_price: '50.00', price_unit: 'yd3', currency: 'USD' }),
                    disabledBedding,
                ],
            }),
        );
        expect(execution.result.ok).toBe(true);
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.cost)).toBe(6_173);
    });

    it('calculates bulk-mass cost only with density', () => {
        const missing = calculate(raw({ layers: [base({ purchase_method: 'bulk_mass' }), disabledBedding] }));
        const supplied = calculate(
            raw({
                layers: [
                    base({
                        purchase_bulk_density: '100',
                        purchase_bulk_density_unit: 'lb_ft3',
                        density_basis: 'purchase_loose_bulk',
                        purchase_method: 'bulk_mass',
                        unit_price: '20',
                        price_unit: 'us_ton',
                        currency: 'USD',
                    }),
                    disabledBedding,
                ],
            }),
        );
        expect(missing.result.errors.some((error) => error.code === 'density_required_for_mass')).toBe(true);
        expect(supplied.result.ok).toBe(true);
    });

    it('does not add a package at an exact volume boundary', () => {
        const execution = calculate(
            raw({
                layers: [
                    base({
                        purchase_method: 'volume_package',
                        volume_per_package: '1.234567901234568',
                        volume_per_package_unit: 'yd3',
                    }),
                    disabledBedding,
                ],
            }),
        );
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.packageCount)).toBe(1);
    });

    it('rounds volume packages up just beyond a boundary', () => {
        const execution = calculate(
            raw({
                layers: [
                    base({
                        purchase_method: 'volume_package',
                        volume_per_package: '1.2345',
                        volume_per_package_unit: 'yd3',
                    }),
                    disabledBedding,
                ],
            }),
        );
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.packageCount)).toBe(2);
    });

    it('handles exact and round-up mass package boundaries', () => {
        const common = {
            purchase_bulk_density: '100',
            purchase_bulk_density_unit: 'lb_ft3',
            density_basis: 'purchase_loose_bulk',
            purchase_method: 'mass_package',
        };
        const exact = calculate(
            raw({
                layers: [
                    base({ ...common, mass_per_package: '1666.666666666667', mass_per_package_unit: 'lb' }),
                    disabledBedding,
                ],
            }),
        );
        const round = calculate(
            raw({
                layers: [base({ ...common, mass_per_package: '1666.6', mass_per_package_unit: 'lb' }), disabledBedding],
            }),
        );
        expect(metric(exact, PAVER_BASE_METRICS.aggregateBase.packageCount)).toBe(2);
        expect(metric(round, PAVER_BASE_METRICS.aggregateBase.packageCount)).toBe(3);
    });

    it('omits package count when package capacity is not selected', () => {
        expect(metric(calculate(), PAVER_BASE_METRICS.aggregateBase.packageCount)).toBeUndefined();
    });

    it('omits invented cost when no price is supplied', () => {
        expect(metric(calculate(), PAVER_BASE_METRICS.totalCost)).toBeUndefined();
    });

    it('marks cost partial when only one enabled layer has price', () => {
        const execution = calculate(
            raw({
                layers: [
                    base({ purchase_method: 'bulk_volume', unit_price: '50', price_unit: 'yd3', currency: 'USD' }),
                    bedding(),
                ],
            }),
        );
        expect(execution.result.assumptions).toContain('Cost status: partial.');
        expect(metric(execution, PAVER_BASE_METRICS.totalCost)).toBeDefined();
    });

    it('uses integer minor units for package cost', () => {
        const execution = calculate(
            raw({
                layers: [
                    base({
                        purchase_method: 'volume_package',
                        volume_per_package: '0.5',
                        volume_per_package_unit: 'yd3',
                        unit_price: '19.99',
                        price_unit: 'package',
                        currency: 'USD',
                    }),
                    disabledBedding,
                ],
            }),
        );
        expect(metric(execution, PAVER_BASE_METRICS.aggregateBase.packageCount)).toBe(3);
        expect(metric(execution, PAVER_BASE_METRICS.totalCost)).toBe(5_997);
    });

    it('produces Imperial and Metric equivalent physical results', () => {
        const imperial = calculate(raw({ layers: [base(), disabledBedding] }));
        const metric = calculate(
            {
                project_type: 'patio',
                included_areas: [area('3.048', '3.048', 'm')],
                excluded_areas: [],
                layers: [
                    base({ rule_key: CUSTOM_BASE_RULE_REF.key, compacted_depth: '101.6', compacted_depth_unit: 'mm' }),
                    disabledBedding,
                ],
            },
            'metric',
        );
        expect(metric.result.ok).toBe(true);
        expect(metric.result.metrics.map((item) => item.value)).toEqual(expect.any(Array));
        expect(
            metric &&
                Number(
                    metric.result.metrics.find((item) => item.key === PAVER_BASE_METRICS.aggregateBase.purchaseVolume)
                        ?.value,
                ),
        ).toBeCloseTo(
            Number(
                imperial.result.metrics.find((item) => item.key === PAVER_BASE_METRICS.aggregateBase.purchaseVolume)
                    ?.value,
            ),
            12,
        );
    });

    it('converts compacted depth to SI before calculation', () => {
        expect(
            metric(calculate(raw({ layers: [base(), disabledBedding] })), PAVER_BASE_METRICS.aggregateBase.depth),
        ).toBeCloseTo(0.1016, 12);
    });

    it('warns about unusual custom layer depth', () => {
        const execution = calculate(
            raw({
                project_type: 'custom',
                layers: [base({ rule_key: CUSTOM_BASE_RULE_REF.key, compacted_depth: '30' }), disabledBedding],
            }),
        );
        expect(execution.result.warnings.some((warning) => warning.code === 'unusual_layer_depth')).toBe(true);
    });

    it('requires explicit final-depth confirmation', () => {
        const execution = calculate(raw({ layers: [base({ depth_confirmed: false }), disabledBedding] }));
        expect(execution.result.errors.some((error) => error.code === 'depth_confirmation_required')).toBe(true);
    });

    it('rejects a pedestrian reference for a driveway without fallback', () => {
        const execution = calculate(raw({ project_type: 'driveway', layers: [base(), disabledBedding] }));
        expect(execution.result.errors.some((error) => error.code === 'rule_application_mismatch')).toBe(true);
    });

    it('supports explicit custom driveway inputs with a caution', () => {
        const execution = calculate(
            raw({
                project_type: 'driveway',
                layers: [base({ rule_key: CUSTOM_BASE_RULE_REF.key, compacted_depth: '8' }), disabledBedding],
            }),
        );
        expect(execution.result.ok).toBe(true);
        expect(execution.result.warnings.some((warning) => warning.code === 'driveway_design_required')).toBe(true);
    });

    it('rejects NaN, Infinity, negative, zero, and a 0.95 pseudo-compaction multiplier', () => {
        for (const value of [Number.NaN, Number.POSITIVE_INFINITY, '-1', '0', '0.95']) {
            const execution = calculate(raw({ layers: [base({ loose_volume_multiplier: value }), disabledBedding] }));
            expect(execution.result.ok).toBe(false);
            expect(execution.result.errors[0]?.field).toContain('layers.0.loose_volume_multiplier');
        }
    });

    it('rejects zero or negative net area', () => {
        const execution = calculate(raw({ excluded_areas: [area('10 ft', '10 ft')] }));
        expect(execution.result.errors.some((error) => error.code === 'net_area_not_positive')).toBe(true);
    });

    it('returns a cross-section view model driven by enabled layer results', () => {
        const execution = calculate();
        expect(execution.viewModel.visualization?.rendererKey).toBe(PAVER_BASE_VISUALIZATION_ID);
        expect(execution.viewModel.visualization?.data.layers).toHaveLength(2);
        expect(execution.viewModel.visualization?.data.notToScale).toBe(true);
    });

    it('runs definition through normalization, rule validation, formula, shopping list, and result renderer', () => {
        const execution = calculate();
        expect(execution.result.ok).toBe(true);
        expect(execution.viewModel.sections.some((section) => section.key === 'aggregate_base')).toBe(true);
        expect(execution.result.provenance.rules).toHaveLength(2);
        expect(execution.result.shoppingList).toHaveLength(2);
    });

    it('keeps all launch definitions, four production families, rules, and fixtures catalog-valid', () => {
        expect(validateCalculatorCatalog()).toMatchObject({
            valid: true,
            definitions: 21,
            formulas: 5,
            rules: 8,
            fixtures: 79,
        });
    });
});
