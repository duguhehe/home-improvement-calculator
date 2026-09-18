export const DRYWALL_SCREW_DEFINITION_ID = 'drywall_screw';
export const FASTENER_GRID_FORMULA_ID = 'fastener_grid_v1';

export const DRYWALL_SCREW_METRICS = {
    netArea: 'net_drywall_area',
    estimatedSheets: 'estimated_sheets',
    framingLines: 'framing_lines',
    edgeFasteners: 'edge_fasteners',
    fieldFasteners: 'field_fasteners',
    sharedEdgeAdjustment: 'shared_edge_adjustment',
    screwsBeforeAllowance: 'screws_before_allowance',
    allowanceQuantity: 'allowance_quantity',
    requiredScrews: 'required_screws',
    packageCount: 'packages_required',
    totalCost: 'total_cost',
} as const;
