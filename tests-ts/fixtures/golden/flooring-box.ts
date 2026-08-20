import {
    COVERAGE_PACKAGE_FORMULA_ID,
    FLOORING_BOX_DEFINITION_ID,
    FLOORING_BOX_METRICS,
} from '../../../resources/js/calculator/flooring-box-identifiers.ts';
import type { GoldenFixture } from './types.ts';

const FORMULA = { key: COVERAGE_PACKAGE_FORMULA_ID, version: '1.0.0' } as const;
const imperialArea = (length: string, width: string) => ({ length, width, unit: 'ft' });
const metricArea = (length: string, width: string) => ({ length, width, unit: 'm' });

export const FLOORING_BOX_GOLDEN_FIXTURES: readonly GoldenFixture[] = [
    {
        id: 'flooring_box_single_room_imperial',
        calculatorKey: FLOORING_BOX_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            included_areas: [imperialArea('10 ft', '12 ft')],
            excluded_areas: [],
            waste_percentage: '0',
            coverage_per_box: '20',
            coverage_per_box_unit: 'ft2',
        },
        expectedMetrics: [
            { key: FLOORING_BOX_METRICS.netArea, siValue: 11.1483648, displayValue: '120', displayUnit: 'ft²' },
            { key: FLOORING_BOX_METRICS.requiredCoverage, siValue: 11.1483648 },
            { key: FLOORING_BOX_METRICS.boxCount, siValue: 6 },
            { key: FLOORING_BOX_METRICS.purchasedCoverage, siValue: 11.1483648 },
        ],
        expectedShoppingList: [
            {
                key: 'flooring_boxes',
                requiredQuantity: 11.1483648,
                purchaseQuantity: 11.1483648,
                packageCount: 6,
            },
        ],
    },
    {
        id: 'flooring_box_single_room_metric_equivalent',
        calculatorKey: FLOORING_BOX_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'metric',
        input: {
            included_areas: [metricArea('3.048', '3.6576')],
            excluded_areas: [],
            waste_percentage: '0',
            coverage_per_box: '1.8580608',
            coverage_per_box_unit: 'm2',
        },
        expectedMetrics: [
            { key: FLOORING_BOX_METRICS.netArea, siValue: 11.1483648, displayValue: '11.15', displayUnit: 'm²' },
            { key: FLOORING_BOX_METRICS.requiredCoverage, siValue: 11.1483648 },
            { key: FLOORING_BOX_METRICS.boxCount, siValue: 6 },
            { key: FLOORING_BOX_METRICS.purchasedCoverage, siValue: 11.1483648 },
        ],
    },
    {
        id: 'flooring_box_multiple_rooms_and_exclusions',
        calculatorKey: FLOORING_BOX_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            included_areas: [imperialArea('10 ft', '12 ft'), imperialArea('8 ft', '10 ft')],
            excluded_areas: [imperialArea('2 ft', '5 ft'), imperialArea('1 ft', '4 ft')],
            waste_percentage: '10',
            coverage_per_box: '20',
            coverage_per_box_unit: 'ft2',
        },
        expectedMetrics: [
            { key: FLOORING_BOX_METRICS.netArea, siValue: 17.27996544, displayValue: '186', displayUnit: 'ft²' },
            { key: FLOORING_BOX_METRICS.wasteAllowance, siValue: 1.727996544 },
            { key: FLOORING_BOX_METRICS.requiredCoverage, siValue: 19.007961984 },
            { key: FLOORING_BOX_METRICS.boxCount, siValue: 11 },
            { key: FLOORING_BOX_METRICS.purchasedCoverage, siValue: 20.4386688 },
            { key: FLOORING_BOX_METRICS.expectedSurplus, siValue: 3.15870336 },
        ],
    },
    {
        id: 'flooring_box_exact_package_coverage',
        calculatorKey: FLOORING_BOX_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            included_areas: [imperialArea('10 ft', '10 ft')],
            excluded_areas: [],
            waste_percentage: '0',
            coverage_per_box: '25',
            coverage_per_box_unit: 'ft2',
        },
        expectedMetrics: [
            { key: FLOORING_BOX_METRICS.requiredCoverage, siValue: 9.290304 },
            { key: FLOORING_BOX_METRICS.boxCount, siValue: 4 },
        ],
    },
    {
        id: 'flooring_box_round_up_boundary',
        calculatorKey: FLOORING_BOX_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            included_areas: [imperialArea('10 ft', '10 ft')],
            excluded_areas: [],
            waste_percentage: '0',
            coverage_per_box: '24.99',
            coverage_per_box_unit: 'ft2',
        },
        expectedMetrics: [
            { key: FLOORING_BOX_METRICS.boxCount, siValue: 5 },
            { key: FLOORING_BOX_METRICS.purchasedCoverage, siValue: 11.608234848 },
        ],
    },
    {
        id: 'flooring_box_minor_unit_cost',
        calculatorKey: FLOORING_BOX_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            included_areas: [imperialArea('10 ft', '10 ft')],
            excluded_areas: [],
            waste_percentage: '0',
            coverage_per_box: '25',
            coverage_per_box_unit: 'ft2',
            price_per_box: '19.99',
            currency: 'USD',
        },
        expectedMetrics: [
            { key: FLOORING_BOX_METRICS.boxCount, siValue: 4 },
            { key: FLOORING_BOX_METRICS.totalCost, siValue: 7_996 },
        ],
        expectedShoppingList: [
            {
                key: 'flooring_boxes',
                requiredQuantity: 9.290304,
                purchaseQuantity: 9.290304,
                packageCount: 4,
                estimatedCostMinor: 7_996,
                currency: 'USD',
            },
        ],
    },
];
