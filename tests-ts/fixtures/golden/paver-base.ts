import {
    LAYER_VOLUME_FORMULA_ID,
    PAVER_BASE_DEFINITION_ID,
    PAVER_BASE_METRICS,
} from '../../../resources/js/calculator/paver-base-identifiers.ts';
import {
    BELGARD_BASE_REFERENCE_REF,
    BELGARD_BEDDING_REFERENCE_REF,
    CUSTOM_BASE_RULE_REF,
    CUSTOM_BEDDING_RULE_REF,
} from '../../../resources/js/calculator/rules/paver-layers.ts';
import type { GoldenFixture } from './types.ts';

const FORMULA = { key: LAYER_VOLUME_FORMULA_ID, version: '1.0.0' } as const;
const imperialArea = (length: string, width: string) => ({ length, width, unit: 'ft' });
const metricArea = (length: string, width: string) => ({ length, width, unit: 'm' });

const imperialBase = (overrides: Readonly<Record<string, unknown>> = {}) => ({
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

const imperialBedding = (overrides: Readonly<Record<string, unknown>> = {}) => ({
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

const disabledBedding = {
    key: 'bedding_layer',
    enabled: false,
    material_label: 'Bedding sand',
};

const customMetricBase = (overrides: Readonly<Record<string, unknown>> = {}) => ({
    key: 'aggregate_base',
    enabled: true,
    material_label: 'Custom aggregate',
    rule_key: CUSTOM_BASE_RULE_REF.key,
    depth_confirmed: true,
    compacted_depth: '100',
    compacted_depth_unit: 'mm',
    loose_volume_multiplier: '1',
    waste_percentage: '0',
    purchase_method: 'none',
    ...overrides,
});

export const PAVER_BASE_GOLDEN_FIXTURES: readonly GoldenFixture[] = [
    {
        id: 'paver_base_sourced_pedestrian_reference',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            project_type: 'patio',
            included_areas: [imperialArea('10 ft', '10 ft')],
            excluded_areas: [],
            layers: [imperialBase(), imperialBedding()],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.netArea, siValue: 9.290304, displayValue: '100', displayUnit: 'ft²' },
            { key: PAVER_BASE_METRICS.aggregateBase.compactedVolume, siValue: 0.9438948864 },
            { key: PAVER_BASE_METRICS.beddingLayer.compactedVolume, siValue: 0.2359737216 },
            { key: PAVER_BASE_METRICS.totalDepth, siValue: 0.127 },
        ],
    },
    {
        id: 'paver_base_custom_application',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'metric',
        input: {
            project_type: 'custom',
            included_areas: [metricArea('10', '10')],
            excluded_areas: [],
            layers: [customMetricBase(), disabledBedding],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.netArea, siValue: 100 },
            { key: PAVER_BASE_METRICS.aggregateBase.purchaseVolume, siValue: 10 },
        ],
    },
    {
        id: 'paver_base_multiple_areas',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            project_type: 'walkway',
            included_areas: [imperialArea('10 ft', '10 ft'), imperialArea('5 ft', '4 ft')],
            excluded_areas: [],
            layers: [imperialBase(), disabledBedding],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.netArea, siValue: 11.1483648, displayValue: '120', displayUnit: 'ft²' },
        ],
    },
    {
        id: 'paver_base_exclusions',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            project_type: 'patio',
            included_areas: [imperialArea('10 ft', '10 ft')],
            excluded_areas: [imperialArea('2 ft', '5 ft')],
            layers: [imperialBase(), disabledBedding],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.netArea, siValue: 8.3612736, displayValue: '90', displayUnit: 'ft²' },
        ],
    },
    {
        id: 'paver_base_base_only_compaction_and_waste',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            project_type: 'patio',
            included_areas: [imperialArea('10 ft', '10 ft')],
            excluded_areas: [],
            layers: [imperialBase({ loose_volume_multiplier: '1.15', waste_percentage: '10' }), disabledBedding],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.aggregateBase.compactedVolume, siValue: 0.9438948864 },
            { key: PAVER_BASE_METRICS.aggregateBase.looseVolume, siValue: 1.08547911936 },
            { key: PAVER_BASE_METRICS.aggregateBase.purchaseVolume, siValue: 1.194027031296 },
        ],
    },
    {
        id: 'paver_base_density_and_mass',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'metric',
        input: {
            project_type: 'custom',
            included_areas: [metricArea('10', '10')],
            excluded_areas: [],
            layers: [
                customMetricBase({
                    purchase_bulk_density: '1600',
                    purchase_bulk_density_unit: 'kg_m3',
                    density_basis: 'purchase_loose_bulk',
                    purchase_method: 'bulk_mass',
                }),
                disabledBedding,
            ],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.aggregateBase.purchaseVolume, siValue: 10 },
            { key: PAVER_BASE_METRICS.aggregateBase.purchaseMass, siValue: 16_000 },
        ],
    },
    {
        id: 'paver_base_volume_package_exact_boundary',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'metric',
        input: {
            project_type: 'custom',
            included_areas: [metricArea('10', '10')],
            excluded_areas: [],
            layers: [
                customMetricBase({
                    purchase_method: 'volume_package',
                    volume_per_package: '10',
                    volume_per_package_unit: 'm3',
                }),
                disabledBedding,
            ],
        },
        expectedMetrics: [{ key: PAVER_BASE_METRICS.aggregateBase.packageCount, siValue: 1 }],
        expectedShoppingList: [
            { key: 'paver_base_aggregate_base', requiredQuantity: 10, purchaseQuantity: 10, packageCount: 1 },
        ],
    },
    {
        id: 'paver_base_volume_package_round_up_and_cost',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'metric',
        input: {
            project_type: 'custom',
            included_areas: [metricArea('10', '10')],
            excluded_areas: [],
            layers: [
                customMetricBase({
                    purchase_method: 'volume_package',
                    volume_per_package: '9.99',
                    volume_per_package_unit: 'm3',
                    unit_price: '19.99',
                    price_unit: 'package',
                    currency: 'USD',
                }),
                disabledBedding,
            ],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.aggregateBase.packageCount, siValue: 2 },
            { key: PAVER_BASE_METRICS.aggregateBase.cost, siValue: 3_998 },
            { key: PAVER_BASE_METRICS.totalCost, siValue: 3_998 },
        ],
        expectedShoppingList: [
            {
                key: 'paver_base_aggregate_base',
                requiredQuantity: 10,
                purchaseQuantity: 19.98,
                packageCount: 2,
                estimatedCostMinor: 3_998,
                currency: 'USD',
            },
        ],
    },
    {
        id: 'paver_base_bedding_only',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            project_type: 'walkway',
            included_areas: [imperialArea('10 ft', '10 ft')],
            excluded_areas: [],
            layers: [{ key: 'aggregate_base', enabled: false, material_label: 'Aggregate base' }, imperialBedding()],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.beddingLayer.compactedVolume, siValue: 0.2359737216 },
            { key: PAVER_BASE_METRICS.totalDepth, siValue: 0.0254 },
        ],
    },
    {
        id: 'paver_base_metric_equivalent',
        calculatorKey: PAVER_BASE_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'metric',
        input: {
            project_type: 'patio',
            included_areas: [metricArea('3.048', '3.048')],
            excluded_areas: [],
            layers: [
                {
                    ...customMetricBase({ material_label: 'Aggregate base' }),
                    compacted_depth: '101.6',
                },
                {
                    key: 'bedding_layer',
                    enabled: true,
                    material_label: 'Bedding sand',
                    rule_key: CUSTOM_BEDDING_RULE_REF.key,
                    depth_confirmed: true,
                    compacted_depth: '25.4',
                    compacted_depth_unit: 'mm',
                    loose_volume_multiplier: '1',
                    waste_percentage: '0',
                    purchase_method: 'none',
                },
            ],
        },
        expectedMetrics: [
            { key: PAVER_BASE_METRICS.netArea, siValue: 9.290304, displayValue: '9.29', displayUnit: 'm²' },
            { key: PAVER_BASE_METRICS.aggregateBase.compactedVolume, siValue: 0.9438948864 },
            { key: PAVER_BASE_METRICS.beddingLayer.compactedVolume, siValue: 0.2359737216 },
        ],
    },
];
