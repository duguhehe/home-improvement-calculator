export const FLOORING_BOX_DEFINITION_ID = 'flooring_box';
export const COVERAGE_PACKAGE_FORMULA_ID = 'coverage_package_v1';

export const FLOORING_BOX_METRICS = {
    netArea: 'net_floor_area',
    wasteAllowance: 'waste_allowance_area',
    requiredCoverage: 'required_coverage',
    boxCount: 'boxes_to_buy',
    purchasedCoverage: 'purchased_coverage',
    expectedSurplus: 'expected_surplus',
    totalCost: 'total_cost',
} as const;
