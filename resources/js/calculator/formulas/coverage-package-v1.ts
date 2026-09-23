import type {
    CalculationResult,
    CalculationWarning,
    FieldError,
    NormalizedInput,
    NormalizedObject,
    NormalizedValue,
    ResultMetric,
} from '../contracts.ts';
import { COVERAGE_PACKAGE_FORMULA_ID, FLOORING_BOX_METRICS } from '../flooring-box-identifiers.ts';
import { calculateMultiArea, type Rectangle } from '../geometry.ts';
import type { FormulaExecutionContext, FormulaPlugin } from '../plugin.ts';
import { calculateCostLine, optimizePackages, parseMoneyToMinorUnits } from '../purchasing.ts';
import { calculateStage8Binding, STAGE8_BINDINGS_BY_FAMILY } from './stage-8-bindings.ts';

const FORMULA_VERSION = '1.0.0';

function isObject(value: unknown): value is NormalizedObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: NormalizedValue | undefined): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parseRectangles(value: NormalizedValue | undefined): readonly Rectangle[] | null {
    if (!Array.isArray(value)) {
        return null;
    }
    const rectangles: Rectangle[] = [];
    for (const candidate of value) {
        if (!isObject(candidate)) {
            return null;
        }
        const length = finiteNumber(candidate.length);
        const width = finiteNumber(candidate.width);
        if (length === null || width === null) {
            return null;
        }
        rectangles.push({ kind: 'rectangle', length, width });
    }
    return rectangles;
}

function failure(
    context: FormulaExecutionContext,
    errors: readonly FieldError[],
    warnings: readonly CalculationWarning[] = [],
): CalculationResult {
    return {
        ok: false,
        calculatorKey: context.calculatorKey,
        formula: { key: COVERAGE_PACKAGE_FORMULA_ID, version: FORMULA_VERSION },
        unitSystem: context.unitSystem,
        metrics: [],
        shoppingList: [],
        steps: [],
        assumptions: [],
        warnings,
        errors,
        provenance: {
            formula: { key: COVERAGE_PACKAGE_FORMULA_ID, version: FORMULA_VERSION },
            rules: [],
            materials: [],
        },
    };
}

function calculate(input: NormalizedInput, context: FormulaExecutionContext): CalculationResult {
    if (context.calculatorKey !== 'flooring_box')
        return calculateStage8Binding(input, context, COVERAGE_PACKAGE_FORMULA_ID);
    const includedAreas = parseRectangles(input.included_areas);
    const excludedAreas = parseRectangles(input.excluded_areas);
    const wastePercentage = finiteNumber(input.waste_percentage);
    const coveragePerBox = finiteNumber(input.coverage_per_box);
    const pricePerBox = input.price_per_box;
    const currency = input.currency;
    if (
        !includedAreas ||
        includedAreas.length === 0 ||
        !excludedAreas ||
        wastePercentage === null ||
        coveragePerBox === null
    ) {
        throw new TypeError('Coverage package requires normalized areas, waste, and package coverage.');
    }

    let geometry: ReturnType<typeof calculateMultiArea>;
    try {
        geometry = calculateMultiArea(includedAreas, excludedAreas);
    } catch {
        return failure(context, [
            {
                field: 'excluded_areas',
                code: 'exclusions_exceed_included_area',
                message: 'Excluded areas cannot exceed the total included floor area.',
            },
        ]);
    }
    if (geometry.netArea <= 0) {
        return failure(context, [
            {
                field: 'excluded_areas',
                code: 'net_area_not_positive',
                message: 'Included floor area must remain greater than excluded area.',
            },
        ]);
    }

    const rawRequiredCoverage = geometry.netArea * (1 + wastePercentage / 100);
    const packagePlan = optimizePackages(rawRequiredCoverage, coveragePerBox);
    const requiredCoverage = packagePlan.requiredQuantity;
    const wasteAllowance = requiredCoverage - geometry.netArea;
    const expectedSurplus = packagePlan.purchaseQuantity - geometry.netArea;
    const warnings: CalculationWarning[] = [];
    if (wastePercentage === 0) {
        warnings.push({
            code: 'zero_waste_allowance',
            severity: 'info',
            field: 'waste_percentage',
            message: 'No waste allowance was added; confirm that this matches your project plan.',
        });
    }

    let estimatedCost: ReturnType<typeof calculateCostLine>['total'] | undefined;
    if (pricePerBox !== undefined) {
        if (typeof pricePerBox !== 'string' || typeof currency !== 'string') {
            return failure(context, [
                {
                    field: 'currency',
                    code: 'currency_required_for_price',
                    message: 'Enter a three-letter currency code when a box price is provided.',
                },
            ]);
        }
        try {
            const unitPrice = parseMoneyToMinorUnits(pricePerBox, currency);
            estimatedCost = calculateCostLine(
                'flooring_box_cost',
                'Flooring boxes',
                packagePlan.packageCount,
                unitPrice,
            ).total;
        } catch (error) {
            return failure(context, [
                {
                    field: 'price_per_box',
                    code: 'invalid_price_precision',
                    message: error instanceof Error ? error.message : 'Price per box is invalid.',
                },
            ]);
        }
    } else if (currency !== undefined) {
        warnings.push({
            code: 'currency_without_price',
            severity: 'info',
            field: 'currency',
            message: 'The currency code is unused because no box price was entered.',
        });
    }

    const metrics: ResultMetric[] = [
        {
            key: FLOORING_BOX_METRICS.netArea,
            label: 'Net floor area',
            value: geometry.netArea,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
        {
            key: FLOORING_BOX_METRICS.wasteAllowance,
            label: 'Waste allowance area',
            value: wasteAllowance,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
        {
            key: FLOORING_BOX_METRICS.requiredCoverage,
            label: 'Required coverage',
            value: requiredCoverage,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
        {
            key: FLOORING_BOX_METRICS.boxCount,
            label: 'Boxes to buy',
            value: packagePlan.packageCount,
            unit: 'package',
            precision: 'whole_package_up',
        },
        {
            key: FLOORING_BOX_METRICS.purchasedCoverage,
            label: 'Purchased coverage',
            value: packagePlan.purchaseQuantity,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
        {
            key: FLOORING_BOX_METRICS.expectedSurplus,
            label: 'Expected surplus after installation',
            value: expectedSurplus,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
    ];
    if (estimatedCost) {
        metrics.push({
            key: FLOORING_BOX_METRICS.totalCost,
            label: 'Estimated total cost',
            value: estimatedCost.minorUnits,
            unit: 'currency_minor',
            currency: estimatedCost.currency,
            precision: 'currency_minor_unit',
        });
    }

    return {
        ok: true,
        calculatorKey: context.calculatorKey,
        formula: { key: COVERAGE_PACKAGE_FORMULA_ID, version: FORMULA_VERSION },
        unitSystem: context.unitSystem,
        metrics,
        shoppingList: [
            {
                key: 'flooring_boxes',
                label: 'Flooring boxes',
                requiredQuantity: requiredCoverage,
                purchaseQuantity: packagePlan.purchaseQuantity,
                unit: 'm2',
                packageCount: packagePlan.packageCount,
                ...(estimatedCost ? { estimatedCost } : {}),
            },
        ],
        steps: [
            'Add the rectangular included areas and subtract the rectangular exclusions.',
            'Apply the user-entered waste percentage to the net floor area.',
            'Round the required coverage up to a whole number of user-specified boxes.',
            'Multiply the whole box count by the optional minor-unit-safe box price.',
        ],
        assumptions: [
            'Every included and excluded area is rectangular and dimensions are measured consistently.',
            'Waste percentage, box coverage, price, and currency are user-supplied project inputs.',
            'Purchased surplus is measured against net installed area, before cuts, damage, or future repairs.',
        ],
        warnings,
        errors: [],
        provenance: {
            formula: { key: COVERAGE_PACKAGE_FORMULA_ID, version: FORMULA_VERSION },
            rules: [],
            materials: [],
        },
    };
}

export const COVERAGE_PACKAGE_FORMULA: FormulaPlugin = {
    key: COVERAGE_PACKAGE_FORMULA_ID,
    version: FORMULA_VERSION,
    sourceFile: 'resources/js/calculator/formulas/coverage-package-v1.ts',
    inputKeys: [
        'included_areas',
        'excluded_areas',
        'waste_percentage',
        'coverage_per_box',
        'price_per_box',
        'currency',
    ],
    outputMetricKeys: [
        FLOORING_BOX_METRICS.netArea,
        FLOORING_BOX_METRICS.wasteAllowance,
        FLOORING_BOX_METRICS.requiredCoverage,
        FLOORING_BOX_METRICS.boxCount,
        FLOORING_BOX_METRICS.purchasedCoverage,
        FLOORING_BOX_METRICS.expectedSurplus,
    ],
    optionalOutputMetricKeys: [FLOORING_BOX_METRICS.totalCost],
    bindings: STAGE8_BINDINGS_BY_FAMILY.coverage_package_v1,
    calculate,
};
