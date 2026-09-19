export const PAVER_BASE_DEFINITION_ID = 'paver_base';
export const LAYER_VOLUME_FORMULA_ID = 'layer_volume_v1';
export const PAVER_BASE_VISUALIZATION_ID = 'paver_base_cross_section_v1';

export const PAVER_BASE_METRICS = {
    grossArea: 'gross_included_area',
    excludedArea: 'excluded_area',
    netArea: 'net_project_area',
    totalDepth: 'total_compacted_depth',
    totalCost: 'total_cost',
    aggregateBase: {
        depth: 'aggregate_base_depth',
        compactedVolume: 'aggregate_base_compacted_volume',
        looseMultiplier: 'aggregate_base_loose_multiplier',
        looseVolume: 'aggregate_base_loose_volume',
        wasteVolume: 'aggregate_base_waste_volume',
        purchaseVolume: 'aggregate_base_purchase_volume',
        density: 'aggregate_base_density',
        purchaseMass: 'aggregate_base_purchase_mass',
        packageCount: 'aggregate_base_package_count',
        cost: 'aggregate_base_cost',
    },
    beddingLayer: {
        depth: 'bedding_layer_depth',
        compactedVolume: 'bedding_layer_compacted_volume',
        looseMultiplier: 'bedding_layer_loose_multiplier',
        looseVolume: 'bedding_layer_loose_volume',
        wasteVolume: 'bedding_layer_waste_volume',
        purchaseVolume: 'bedding_layer_purchase_volume',
        density: 'bedding_layer_density',
        purchaseMass: 'bedding_layer_purchase_mass',
        packageCount: 'bedding_layer_package_count',
        cost: 'bedding_layer_cost',
    },
} as const;
