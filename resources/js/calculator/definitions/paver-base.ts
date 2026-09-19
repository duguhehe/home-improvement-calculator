import type { CalculatorDefinition } from '../definition.ts';
import {
    LAYER_VOLUME_FORMULA_ID,
    PAVER_BASE_DEFINITION_ID,
    PAVER_BASE_METRICS,
    PAVER_BASE_VISUALIZATION_ID,
} from '../paver-base-identifiers.ts';
import { PAVER_LAYER_RULE_REFERENCES } from '../rules/paver-layers.ts';

type LayerMetrics = Readonly<{
    depth: string;
    compactedVolume: string;
    looseMultiplier: string;
    looseVolume: string;
    wasteVolume: string;
    purchaseVolume: string;
    density: string;
    purchaseMass: string;
    packageCount: string;
    cost: string;
}>;

const layerMetrics = (metrics: LayerMetrics): readonly string[] => [
    metrics.depth,
    metrics.compactedVolume,
    metrics.looseMultiplier,
    metrics.looseVolume,
    metrics.wasteVolume,
    metrics.purchaseVolume,
    metrics.density,
    metrics.purchaseMass,
    metrics.packageCount,
    metrics.cost,
];

export const PAVER_BASE_DEFINITION: CalculatorDefinition = {
    key: PAVER_BASE_DEFINITION_ID,
    version: '1.0.0',
    title: 'Paver Base Calculator',
    description: 'Estimate compacted, loose, and purchase quantities for separate aggregate-base and bedding layers.',
    route: '/pavers/paver-base-calculator/',
    visibility: 'public',
    formula: { key: LAYER_VOLUME_FORMULA_ID, version: '1.0.0' },
    unitSystems: ['imperial', 'metric'],
    defaultUnitSystem: 'imperial',
    fields: [
        {
            key: 'project_type',
            kind: 'select',
            label: 'Project or application type',
            description: 'Used only to check reference applicability; it is not a structural design.',
            required: true,
            options: [
                { value: 'patio', label: 'Patio' },
                { value: 'walkway', label: 'Walkway' },
                { value: 'driveway', label: 'Driveway' },
                { value: 'custom', label: 'Custom or other' },
            ],
        },
        {
            key: 'included_areas',
            kind: 'area_collection',
            label: 'Included project areas',
            description: 'Add every rectangular area that receives the selected material layers.',
            required: true,
            minItems: 1,
            maxItems: 20,
            safeLengthRangeSi: { min: 0.01, max: 1_000 },
            units: { imperial: ['ft'], metric: ['m'] },
            defaultUnit: { imperial: 'ft', metric: 'm' },
            imperialFormat: 'feet_inches',
        },
        {
            key: 'excluded_areas',
            kind: 'area_collection',
            label: 'Excluded project areas',
            description: 'Optionally subtract rectangular areas that receive none of the selected layers.',
            required: false,
            minItems: 0,
            maxItems: 20,
            safeLengthRangeSi: { min: 0.01, max: 1_000 },
            units: { imperial: ['ft'], metric: ['m'] },
            defaultUnit: { imperial: 'ft', metric: 'm' },
            imperialFormat: 'feet_inches',
        },
        {
            key: 'layers',
            kind: 'material_layer_collection',
            label: 'Material layers',
            description:
                'Configure aggregate base and bedding independently, including purchase basis and optional cost.',
            required: true,
            minItems: 2,
            maxItems: 2,
            layerKeys: ['aggregate_base', 'bedding_layer'],
            safeDepthRangeSi: { min: 0.001, max: 2 },
            safeMultiplierRange: { min: 1, max: 3 },
            safeWasteRange: { min: 0, max: 100 },
            safeDensityRangeSi: { min: 1, max: 5_000 },
            safePackageVolumeRangeSi: { min: 0.000001, max: 1_000 },
            safePackageMassRangeSi: { min: 0.001, max: 1_000_000 },
            depthUnits: { imperial: ['in'], metric: ['mm', 'cm'] },
            defaultDepthUnit: { imperial: 'in', metric: 'mm' },
            densityUnits: { imperial: ['lb_ft3'], metric: ['kg_m3'] },
            defaultDensityUnit: { imperial: 'lb_ft3', metric: 'kg_m3' },
            volumeUnits: { imperial: ['ft3', 'yd3'], metric: ['l', 'm3'] },
            defaultVolumeUnit: { imperial: 'ft3', metric: 'l' },
            massUnits: { imperial: ['lb', 'us_ton'], metric: ['kg'] },
            defaultMassUnit: { imperial: 'lb', metric: 'kg' },
        },
    ],
    rules: PAVER_LAYER_RULE_REFERENCES,
    materials: [],
    renderer: {
        sections: [
            {
                key: 'project_area',
                title: 'Project area',
                metricKeys: [
                    PAVER_BASE_METRICS.grossArea,
                    PAVER_BASE_METRICS.excludedArea,
                    PAVER_BASE_METRICS.netArea,
                    PAVER_BASE_METRICS.totalDepth,
                ],
            },
            {
                key: 'aggregate_base',
                title: 'Aggregate base layer',
                metricKeys: layerMetrics(PAVER_BASE_METRICS.aggregateBase),
            },
            {
                key: 'bedding_layer',
                title: 'Bedding layer',
                metricKeys: layerMetrics(PAVER_BASE_METRICS.beddingLayer),
            },
            {
                key: 'cost_summary',
                title: 'Cost summary',
                metricKeys: [PAVER_BASE_METRICS.totalCost],
            },
        ],
        visualizationRendererKey: PAVER_BASE_VISUALIZATION_ID,
    },
    analyticsEvents: [
        'calculator_view',
        'calculation_started',
        'calculation_succeeded',
        'calculation_validation_failed',
        'unit_system_changed',
        'advanced_options_opened',
    ],
};
