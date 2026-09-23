import type {
    CalculationResult,
    CalculationWarning,
    FieldError,
    NormalizedInput,
    ResultMetric,
    ShoppingListItem,
    UnitCode,
} from '../contracts.ts';
import { stage8Spec, STAGE8_CALCULATOR_SPECS, type Stage8FormulaFamily } from '../definitions/stage-8-launch.ts';
import type { FormulaBindingContract, FormulaExecutionContext } from '../plugin.ts';
import { calculateCostLine, optimizePackages, parseMoneyToMinorUnits } from '../purchasing.ts';

const FAMILY_VERSION = '1.0.0';

export const STAGE8_BINDINGS_BY_FAMILY: Readonly<
    Record<Stage8FormulaFamily, Readonly<Record<string, FormulaBindingContract>>>
> = {
    linear_equal_spacing_v1: {},
    coverage_package_v1: {},
    fastener_grid_v1: {},
    layer_volume_v1: {},
};

for (const spec of STAGE8_CALCULATOR_SPECS) {
    (STAGE8_BINDINGS_BY_FAMILY[spec.family] as Record<string, FormulaBindingContract>)[spec.calculatorKey] = {
        inputKeys: spec.fields.map((field) => field.key),
        outputMetricKeys: spec.requiredMetrics,
        optionalOutputMetricKeys: spec.optionalMetrics,
    };
}

function number(input: NormalizedInput, key: string): number {
    const value = input[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError(`${key} must be normalized.`);
    return value;
}

function optionalNumber(input: NormalizedInput, key: string): number | undefined {
    const value = input[key];
    if (value === undefined) return undefined;
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError(`${key} must be normalized.`);
    return value;
}

function whole(value: number, field: string, errors: FieldError[]): number {
    if (!Number.isSafeInteger(value) || value < 1) {
        errors.push({ field, code: 'whole_number_required', message: 'Enter a positive whole number.' });
    }
    return value;
}

function metric(
    key: string,
    label: string,
    value: number,
    unit: UnitCode,
    displayUnits?: ResultMetric['displayUnits'],
): ResultMetric {
    const precision =
        unit === 'each'
            ? 'whole_item_up'
            : unit === 'package'
              ? 'whole_package_up'
              : unit === 'm'
                ? 'length_practical'
                : unit === 'm2'
                  ? 'area_practical'
                  : unit === 'm3' || unit === 'kg'
                    ? 'volume_practical'
                    : 'ratio_practical';
    return { key, label, value, unit, ...(displayUnits ? { displayUnits } : {}), precision };
}

function failure(
    family: Stage8FormulaFamily,
    context: FormulaExecutionContext,
    errors: readonly FieldError[],
    warnings: readonly CalculationWarning[] = [],
): CalculationResult {
    return {
        ok: false,
        calculatorKey: context.calculatorKey,
        formula: { key: family, version: FAMILY_VERSION },
        unitSystem: context.unitSystem,
        metrics: [],
        shoppingList: [],
        steps: [],
        assumptions: [],
        warnings,
        errors,
        provenance: { formula: { key: family, version: FAMILY_VERSION }, rules: [], materials: [] },
    };
}

function purchase(
    input: NormalizedInput,
    requiredQuantity: number,
    unit: UnitCode,
    itemKey: string,
    label: string,
    errors: FieldError[],
    warnings: CalculationWarning[],
): Readonly<{ metrics: ResultMetric[]; item: ShoppingListItem }> {
    const capacity = optionalNumber(input, 'package_capacity');
    const rawPrice = input.package_price;
    const currency = input.currency;
    let packageCount: number | undefined;
    let purchaseQuantity = requiredQuantity;
    if (capacity !== undefined) {
        if (capacity <= 0)
            errors.push({
                field: 'package_capacity',
                code: 'package_capacity_positive',
                message: 'Package capacity must be greater than zero.',
            });
        else if (unit === 'each' && !Number.isSafeInteger(capacity))
            errors.push({
                field: 'package_capacity',
                code: 'whole_package_capacity_required',
                message: 'Items per package must be a positive whole number.',
            });
        else {
            const plan = optimizePackages(requiredQuantity, capacity);
            packageCount = plan.packageCount;
            purchaseQuantity = plan.purchaseQuantity;
        }
    }
    let estimatedCost: ShoppingListItem['estimatedCost'];
    if (rawPrice !== undefined) {
        if (capacity === undefined)
            errors.push({
                field: 'package_capacity',
                code: 'capacity_required_for_price',
                message: 'Enter package capacity before adding a package price.',
            });
        else if (typeof rawPrice !== 'string' || typeof currency !== 'string')
            errors.push({
                field: 'currency',
                code: 'currency_required_for_price',
                message: 'Enter a three-letter currency code with price.',
            });
        else {
            try {
                const unitPrice = parseMoneyToMinorUnits(rawPrice, currency);
                estimatedCost = calculateCostLine(`${itemKey}_cost`, label, packageCount ?? 0, unitPrice).total;
            } catch (error) {
                errors.push({
                    field: 'package_price',
                    code: 'invalid_price_precision',
                    message: error instanceof Error ? error.message : 'Price is invalid.',
                });
            }
        }
    } else if (currency !== undefined)
        warnings.push({
            code: 'currency_without_price',
            severity: 'info',
            field: 'currency',
            message: 'Currency is unused because no package price was entered.',
        });
    const metrics: ResultMetric[] = [];
    if (packageCount !== undefined) {
        metrics.push(metric('package_count', 'Packages to buy', packageCount, 'package'));
        metrics.push(metric('purchase_quantity', 'Purchased quantity', purchaseQuantity, unit, displayFor(unit)));
    }
    if (estimatedCost)
        metrics.push({
            key: 'total_cost',
            label: 'Estimated total cost',
            value: estimatedCost.minorUnits,
            unit: 'currency_minor',
            currency: estimatedCost.currency,
            precision: 'currency_minor_unit',
        });
    return {
        metrics,
        item: {
            key: itemKey,
            label,
            requiredQuantity,
            purchaseQuantity,
            unit,
            ...(packageCount !== undefined ? { packageCount } : {}),
            ...(estimatedCost ? { estimatedCost } : {}),
        },
    };
}

function displayFor(unit: UnitCode): ResultMetric['displayUnits'] | undefined {
    if (unit === 'm') return { imperial: 'ft', metric: 'm' };
    if (unit === 'm2') return { imperial: 'ft2', metric: 'm2' };
    if (unit === 'm3') return { imperial: 'ft3', metric: 'm3' };
    if (unit === 'kg') return { imperial: 'lb', metric: 'kg' };
    return undefined;
}

function positiveNet(gross: number, excluded: number, field = 'excluded_area'): number | FieldError {
    if (excluded >= gross)
        return {
            field,
            code: 'net_quantity_not_positive',
            message: 'Excluded quantity must be less than the included quantity.',
        };
    return gross - excluded;
}

function finish(
    family: Stage8FormulaFamily,
    context: FormulaExecutionContext,
    metrics: ResultMetric[],
    shoppingList: ShoppingListItem[],
    steps: readonly string[],
    assumptions: readonly string[],
    warnings: CalculationWarning[],
    errors: FieldError[],
): CalculationResult {
    if (errors.length > 0) return failure(family, context, errors, warnings);
    warnings.push({
        code: 'estimate_only',
        severity: 'caution',
        message:
            'This result is an estimate. Verify measurements, product instructions, project documents, and local requirements before purchasing or building.',
    });
    return {
        ok: true,
        calculatorKey: context.calculatorKey,
        formula: { key: family, version: FAMILY_VERSION },
        unitSystem: context.unitSystem,
        metrics,
        shoppingList,
        steps,
        assumptions,
        warnings,
        errors: [],
        provenance: { formula: { key: family, version: FAMILY_VERSION }, rules: [], materials: [] },
    };
}

function coverage(
    input: NormalizedInput,
    context: FormulaExecutionContext,
    family: Stage8FormulaFamily,
): CalculationResult {
    const key = context.calculatorKey;
    const errors: FieldError[] = [];
    const warnings: CalculationWarning[] = [];
    let metrics: ResultMetric[] = [];
    let itemKey = key;
    let itemLabel = stage8Spec(key)?.title.replace(' Calculator', '') ?? key;
    let required = 0;
    let unit: UnitCode = 'm2';
    let steps: string[] = [];
    const assumptions = [
        'All coverage, allowance, package-capacity, and price values are explicit project or product inputs.',
    ];

    if (key === 'drywall_tape') {
        const net = number(input, 'required_length');
        const allowance = (net * number(input, 'allowance_percentage')) / 100;
        required = net + allowance;
        unit = 'm';
        itemKey = 'drywall_tape';
        itemLabel = 'Drywall tape';
        metrics = [
            metric('net_length', 'Measured joint length', net, 'm', displayFor('m')),
            metric('allowance_quantity', 'Tape allowance', allowance, 'm', displayFor('m')),
            metric('required_quantity', 'Required tape length', required, 'm', displayFor('m')),
        ];
        steps = [
            'Use the measured tapeable joint length.',
            'Apply the explicit allowance.',
            'Round up to whole rolls using the entered roll length.',
        ];
    } else {
        const gross = number(input, 'gross_area');
        const excluded = optionalNumber(input, 'excluded_area') ?? 0;
        const netResult = positiveNet(gross, excluded);
        if (typeof netResult !== 'number') return failure(family, context, [netResult]);
        const net = netResult;
        if (key === 'drywall_mud') {
            const applied = net * number(input, 'application_factor');
            const allowance = (applied * number(input, 'allowance_percentage')) / 100;
            required = applied + allowance;
            itemKey = 'drywall_joint_compound';
            itemLabel = 'Drywall joint compound';
            metrics = [
                metric('net_area', 'Net drywall area', net, 'm2', displayFor('m2')),
                metric('allowance_quantity', 'Allowance area', allowance, 'm2', displayFor('m2')),
                metric('required_quantity', 'Coverage required', required, 'm2', displayFor('m2')),
            ];
            steps = [
                'Subtract exclusions from gross drywall area.',
                'Multiply by the explicit coat/application factor.',
                'Apply allowance and round up to product containers.',
            ];
        } else if (key === 'ceiling_drywall') {
            const allowance = (net * number(input, 'allowance_percentage')) / 100;
            required = net + allowance;
            const sheetArea = number(input, 'sheet_length') * number(input, 'sheet_width');
            const sheets = Math.ceil(required / sheetArea - 1e-12);
            itemKey = 'ceiling_drywall_panels';
            itemLabel = 'Ceiling drywall sheets';
            unit = 'each';
            metrics = [
                metric('net_area', 'Net ceiling area', net, 'm2', displayFor('m2')),
                metric('allowance_quantity', 'Sheet allowance area', allowance, 'm2', displayFor('m2')),
                metric('required_quantity', 'Required sheet coverage', required, 'm2', displayFor('m2')),
                metric('sheet_count', 'Sheets required', sheets, 'each'),
            ];
            const buy = purchase(input, sheets, 'each', itemKey, itemLabel, errors, warnings);
            return finish(
                family,
                context,
                [...metrics, ...buy.metrics],
                [buy.item],
                [
                    'Subtract exclusions from gross ceiling area.',
                    'Apply the explicit allowance.',
                    'Divide by actual sheet area and round up to whole sheets.',
                    'Optionally round sheets to entered package capacity.',
                ],
                assumptions,
                warnings,
                errors,
            );
        } else if (key === 'insulation_bags') {
            const allowance = (net * number(input, 'allowance_percentage')) / 100;
            required = net + allowance;
            itemKey = 'insulation_bags';
            itemLabel = 'Insulation bags';
            metrics = [
                metric('net_area', 'Net insulation area', net, 'm2', displayFor('m2')),
                metric('target_r_value', 'Target R-value', number(input, 'target_r_value'), 'ratio'),
                metric(
                    'minimum_thickness',
                    'Product minimum thickness',
                    number(input, 'minimum_thickness'),
                    'm',
                    displayFor('m'),
                ),
                metric('allowance_quantity', 'Installation allowance area', allowance, 'm2', displayFor('m2')),
                metric('required_quantity', 'Coverage required', required, 'm2', displayFor('m2')),
            ];
            steps = [
                'Subtract exclusions from the gross area.',
                'Retain the user-entered product R-value and minimum thickness.',
                'Apply allowance and round up using product coverage per bag.',
            ];
        } else {
            const allowance = (net * number(input, 'allowance_percentage')) / 100;
            required = net + allowance;
            itemKey =
                key === 'flooring_waste'
                    ? 'flooring_material'
                    : key === 'underlayment'
                      ? 'flooring_underlayment'
                      : 'tile_boxes';
            itemLabel =
                key === 'flooring_waste'
                    ? 'Flooring material'
                    : key === 'underlayment'
                      ? 'Flooring underlayment'
                      : 'Tile boxes';
            metrics = [
                metric('net_area', 'Net project area', net, 'm2', displayFor('m2')),
                metric('allowance_quantity', 'Allowance area', allowance, 'm2', displayFor('m2')),
                metric('required_quantity', 'Required coverage', required, 'm2', displayFor('m2')),
            ];
            steps = [
                'Subtract excluded area from gross area.',
                'Apply only the entered allowance.',
                'If package coverage is supplied, round required coverage up to whole packages.',
            ];
        }
    }
    const buy = purchase(input, required, unit, itemKey, itemLabel, errors, warnings);
    return finish(family, context, [...metrics, ...buy.metrics], [buy.item], steps, assumptions, warnings, errors);
}

function linear(
    input: NormalizedInput,
    context: FormulaExecutionContext,
    family: Stage8FormulaFamily,
): CalculationResult {
    const key = context.calculatorKey;
    const errors: FieldError[] = [];
    const warnings: CalculationWarning[] = [];
    let metrics: ResultMetric[] = [];
    let shopping: ShoppingListItem[] = [];
    let steps: string[] = [];
    const assumptions = [
        'Spacing and member dimensions are user-approved project inputs; no structural size or load capacity is selected.',
    ];
    if (key === 'fence_picket_spacing') {
        const run = number(input, 'run_length');
        const width = number(input, 'member_width');
        const maximumGap = number(input, 'maximum_gap');
        if (width > run)
            errors.push({
                field: 'member_width',
                code: 'member_wider_than_run',
                message: 'Picket width cannot exceed the clear run.',
            });
        const count = Math.max(1, Math.ceil((run + maximumGap) / (width + maximumGap) - 1e-12));
        const gap = count === 1 ? 0 : (run - count * width) / (count - 1);
        if (gap < -1e-9)
            errors.push({
                field: 'maximum_gap',
                code: 'layout_impossible',
                message: 'These dimensions cannot produce a non-negative equal gap.',
            });
        metrics = [
            metric('member_count', 'Pickets required', count, 'each'),
            metric('actual_spacing', 'Equal clear gap', Math.max(0, gap), 'm', displayFor('m')),
            metric('occupied_length', 'Picket width total', count * width, 'm', displayFor('m')),
        ];
        const buy = purchase(input, count, 'each', 'fence_pickets', 'Fence pickets', errors, warnings);
        metrics.push(...buy.metrics);
        shopping = [buy.item];
        steps = [
            'Choose the least whole picket count that fills the run without exceeding the maximum gap.',
            'Distribute the remaining clear space equally.',
            'Optionally round pickets to whole packages.',
        ];
    } else if (key === 'privacy_fence') {
        const run = number(input, 'run_length');
        const maximum = number(input, 'maximum_spacing');
        const bays = Math.ceil(run / maximum - 1e-12);
        const posts = bays + 1;
        const mode = input.infill_mode;
        const width = number(input, 'member_width');
        const gap = number(input, 'member_gap');
        if (typeof mode !== 'string') throw new TypeError('infill_mode must be normalized.');
        const infill = mode === 'panel' ? bays : Math.ceil(run / (width + gap) - 1e-12);
        const rails = whole(number(input, 'rails_per_bay'), 'rails_per_bay', errors) * bays;
        const concrete = number(input, 'concrete_per_post') * posts;
        metrics = [
            metric('post_count', 'Posts required', posts, 'each'),
            metric('bay_count', 'Fence bays', bays, 'each'),
            metric('infill_count', mode === 'panel' ? 'Panels required' : 'Pickets required', infill, 'each'),
            metric('rail_count', 'Rails required', rails, 'each'),
            metric('rail_length', 'Total rail length', number(input, 'rails_per_bay') * run, 'm', displayFor('m')),
            metric(
                'concrete_volume',
                'Concrete volume from entered per-post quantity',
                concrete,
                'm3',
                displayFor('m3'),
            ),
        ];
        const buy = purchase(
            input,
            infill,
            'each',
            mode === 'panel' ? 'privacy_fence_panels' : 'privacy_fence_pickets',
            mode === 'panel' ? 'Privacy fence panels' : 'Privacy fence pickets',
            errors,
            warnings,
        );
        metrics.push(...buy.metrics);
        shopping = [
            {
                key: 'privacy_fence_posts',
                label: 'Fence posts',
                requiredQuantity: posts,
                purchaseQuantity: posts,
                unit: 'each',
            },
            buy.item,
            {
                key: 'privacy_fence_rails',
                label: 'Fence rails',
                requiredQuantity: rails,
                purchaseQuantity: rails,
                unit: 'each',
            },
            {
                key: 'privacy_fence_concrete',
                label: 'Fence-post concrete',
                requiredQuantity: concrete,
                purchaseQuantity: concrete,
                unit: 'm3',
            },
        ];
        steps = [
            'Divide the run into whole bays no longer than the entered maximum.',
            'Count terminal posts, infill units, and rails independently.',
            'Multiply posts by the explicit concrete-per-post quantity.',
        ];
    } else if (key === 'deck_joist') {
        const run = number(input, 'run_length');
        const maximum = number(input, 'maximum_spacing');
        const intervals = Math.ceil(run / maximum - 1e-12);
        const count = intervals + 1;
        const actual = run / intervals;
        const rawLength = count * number(input, 'member_length');
        const allowance = (rawLength * number(input, 'waste_percentage')) / 100;
        const required = rawLength + allowance;
        metrics = [
            metric('member_count', 'Joists required', count, 'each'),
            metric('actual_spacing', 'Equalized joist spacing', actual, 'm', displayFor('m')),
            metric('raw_length', 'Raw joist length', rawLength, 'm', displayFor('m')),
            metric('allowance_quantity', 'Length allowance', allowance, 'm', displayFor('m')),
            metric('required_quantity', 'Required joist length', required, 'm', displayFor('m')),
        ];
        const buy = purchase(input, count, 'each', 'deck_joists', 'Deck joists', errors, warnings);
        metrics.push(...buy.metrics);
        shopping = [buy.item];
        steps = [
            'Create whole spacing intervals no greater than the entered maximum.',
            'Include both boundary joist lines.',
            'Multiply joist count by length and disclose the explicit allowance.',
        ];
    } else {
        const length = number(input, 'surface_length');
        const width = number(input, 'surface_width');
        const rowMax = number(input, 'row_spacing');
        const columnMax = number(input, 'column_spacing');
        const rowIntervals = Math.ceil(width / rowMax - 1e-12);
        const columnIntervals = Math.ceil(length / columnMax - 1e-12);
        const rows = rowIntervals + 1;
        const columns = columnIntervals + 1;
        const required = rows * columns;
        metrics = [
            metric('row_count', 'Footing rows', rows, 'each'),
            metric('column_count', 'Footing columns', columns, 'each'),
            metric('row_spacing_actual', 'Actual row spacing', width / rowIntervals, 'm', displayFor('m')),
            metric('column_spacing_actual', 'Actual column spacing', length / columnIntervals, 'm', displayFor('m')),
            metric('required_quantity', 'Footings required', required, 'each'),
        ];
        const buy = purchase(input, required, 'each', 'deck_footings', 'Deck footings', errors, warnings);
        metrics.push(...buy.metrics);
        shopping = [buy.item];
        steps = [
            'Create whole intervals on each rectangular axis no greater than the approved maximums.',
            'Include both perimeter grid lines.',
            'Multiply rows by columns; no footing size or capacity is designed.',
        ];
    }
    return finish(family, context, metrics, shopping, steps, assumptions, warnings, errors);
}

function fastener(
    input: NormalizedInput,
    context: FormulaExecutionContext,
    family: Stage8FormulaFamily,
): CalculationResult {
    const errors: FieldError[] = [];
    const warnings: CalculationWarning[] = [];
    const length = number(input, 'surface_length');
    const width = number(input, 'surface_width');
    const board = number(input, 'member_width');
    const gap = number(input, 'member_gap');
    const support = number(input, 'support_spacing');
    if (board + gap > width + gap)
        errors.push({
            field: 'member_width',
            code: 'member_wider_than_surface',
            message: 'Board width cannot exceed deck width.',
        });
    const rows = Math.ceil(width / (board + gap) - 1e-12);
    const supportLines = Math.ceil(length / support - 1e-12) + 1;
    const crossings = rows * supportLines;
    const base = crossings * whole(number(input, 'fasteners_per_crossing'), 'fasteners_per_crossing', errors);
    const required = Math.ceil(base * (1 + number(input, 'allowance_percentage') / 100) - 1e-12);
    const allowance = required - base;
    const metrics = [
        metric('member_rows', 'Deck-board rows', rows, 'each'),
        metric('support_lines', 'Joist/support lines', supportLines, 'each'),
        metric('crossings', 'Board/support crossings', crossings, 'each'),
        metric('base_fasteners', 'Screws before allowance', base, 'each'),
        metric('allowance_quantity', 'Screw allowance', allowance, 'each'),
        metric('required_quantity', 'Screws required', required, 'each'),
    ];
    const buy = purchase(input, required, 'each', 'deck_screws', 'Deck screws', errors, warnings);
    metrics.push(...buy.metrics);
    return finish(
        family,
        context,
        metrics,
        [buy.item],
        [
            'Count board rows from actual face width and gap.',
            'Count support lines from the entered spacing and include both boundaries.',
            'Multiply crossings by explicit screws per crossing, then apply allowance and package rounding.',
        ],
        [
            'The layout is orthogonal; diagonal, hidden-fastener, proprietary, and boundary details require manufacturer-specific planning.',
        ],
        warnings,
        errors,
    );
}

function layer(
    input: NormalizedInput,
    context: FormulaExecutionContext,
    family: Stage8FormulaFamily,
): CalculationResult {
    const key = context.calculatorKey;
    const errors: FieldError[] = [];
    const warnings: CalculationWarning[] = [];
    let metrics: ResultMetric[] = [];
    let required = 0;
    let itemKey = key;
    let itemLabel = stage8Spec(key)?.title.replace(' Calculator', '') ?? key;
    let steps: string[] = [];
    if (key === 'fence_post_concrete') {
        const count = whole(number(input, 'hole_count'), 'hole_count', errors);
        const holeRadius = number(input, 'hole_diameter') / 2;
        const postRadius = number(input, 'post_diameter') / 2;
        const depth = number(input, 'hole_depth');
        if (postRadius >= holeRadius)
            errors.push({
                field: 'post_diameter',
                code: 'post_not_smaller_than_hole',
                message: 'Post diameter must be smaller than hole diameter.',
            });
        const gross = Math.PI * holeRadius * holeRadius * depth * count;
        const displacement = Math.PI * postRadius * postRadius * depth * count;
        const net = gross - displacement;
        const allowance = (net * number(input, 'waste_percentage')) / 100;
        required = net + allowance;
        itemKey = 'fence_post_concrete';
        itemLabel = 'Fence-post concrete';
        metrics = [
            metric('gross_hole_volume', 'Gross hole volume', gross, 'm3', displayFor('m3')),
            metric('post_displacement_volume', 'Post displacement', displacement, 'm3', displayFor('m3')),
            metric('net_volume', 'Net concrete volume', net, 'm3', displayFor('m3')),
            metric('allowance_quantity', 'Concrete allowance', allowance, 'm3', displayFor('m3')),
            metric('required_quantity', 'Concrete required', required, 'm3', displayFor('m3')),
        ];
        steps = [
            'Calculate cylindrical hole volume for all holes.',
            'Subtract cylindrical post displacement.',
            'Apply the explicit allowance and optional product yield.',
        ];
    } else if (key === 'tile_grout') {
        const tileLength = number(input, 'tile_length');
        const tileWidth = number(input, 'tile_width');
        const jointWidth = number(input, 'joint_width');
        const depth = number(input, 'joint_depth');
        if (jointWidth >= Math.min(tileLength, tileWidth))
            errors.push({
                field: 'joint_width',
                code: 'joint_too_wide',
                message: 'Joint width must be smaller than both tile dimensions.',
            });
        const moduleArea = (tileLength + jointWidth) * (tileWidth + jointWidth);
        const fraction = 1 - (tileLength * tileWidth) / moduleArea;
        const net = number(input, 'gross_area') * fraction * depth;
        const allowance = (net * number(input, 'waste_percentage')) / 100;
        required = net + allowance;
        itemKey = 'tile_grout';
        itemLabel = 'Tile grout';
        metrics = [
            metric('joint_fraction', 'Theoretical joint-area fraction', fraction, 'ratio'),
            metric('net_volume', 'Theoretical joint volume', net, 'm3', displayFor('m3')),
            metric('allowance_quantity', 'Grout allowance', allowance, 'm3', displayFor('m3')),
            metric('required_quantity', 'Theoretical grout volume required', required, 'm3', displayFor('m3')),
        ];
        steps = [
            'Model one repeating tile-plus-joint cell without double-counting intersections.',
            'Apply joint depth across the theoretical joint fraction.',
            'Apply explicit allowance and optional product container capacity.',
        ];
        warnings.push({
            code: 'theoretical_grout_volume',
            severity: 'caution',
            message:
                'Theoretical joint volume is not guaranteed product coverage; tile profile, application, cleanup, and product formulation change consumption.',
        });
    } else {
        const gross = number(input, 'gross_area');
        const excluded = optionalNumber(input, 'excluded_area') ?? 0;
        const netResult = positiveNet(gross, excluded);
        if (typeof netResult !== 'number') return failure(family, context, [netResult]);
        const compacted = netResult * number(input, 'layer_depth');
        const loose = compacted * number(input, 'loose_multiplier');
        const allowance = (loose * number(input, 'waste_percentage')) / 100;
        required = loose + allowance;
        itemKey = key === 'paver_sand' ? 'paver_bedding_sand' : 'driveway_gravel';
        itemLabel = key === 'paver_sand' ? 'Paver bedding sand' : 'Driveway gravel';
        metrics = [
            metric('net_area', 'Net project area', netResult, 'm2', displayFor('m2')),
            metric('compacted_volume', 'Compacted design volume', compacted, 'm3', displayFor('m3')),
            metric('loose_volume', 'Loose volume before allowance', loose, 'm3', displayFor('m3')),
            metric('allowance_quantity', 'Material allowance', allowance, 'm3', displayFor('m3')),
            metric('required_quantity', 'Purchase volume required', required, 'm3', displayFor('m3')),
        ];
        const bulkDensity = optionalNumber(input, 'bulk_density');
        if (bulkDensity !== undefined)
            metrics.push(
                metric(
                    'purchase_mass',
                    'Purchase mass at entered bulk density',
                    required * bulkDensity,
                    'kg',
                    displayFor('kg'),
                ),
            );
        steps = [
            'Subtract exclusions from gross area.',
            'Multiply net area by confirmed compacted depth.',
            'Apply the explicit loose-volume multiplier and allowance.',
            'Optionally convert with purchase-state density and package capacity.',
        ];
        warnings.push({
            code: 'material_design_required',
            severity: 'caution',
            message:
                'Depth, gradation, drainage, compaction, and supplier state require project-specific verification.',
        });
    }
    const buy = purchase(input, required, 'm3', itemKey, itemLabel, errors, warnings);
    metrics.push(...buy.metrics);
    return finish(
        family,
        context,
        metrics,
        [buy.item],
        steps,
        [
            'Geometry is idealized and all yield, multiplier, density, package, and price values are explicit user or product inputs.',
        ],
        warnings,
        errors,
    );
}

export function calculateStage8Binding(
    input: NormalizedInput,
    context: FormulaExecutionContext,
    family: Stage8FormulaFamily,
): CalculationResult {
    const spec = stage8Spec(context.calculatorKey);
    if (!spec || spec.family !== family)
        throw new TypeError(`Calculator ${context.calculatorKey} is not bound to ${family}.`);
    if (family === 'coverage_package_v1') return coverage(input, context, family);
    if (family === 'linear_equal_spacing_v1') return linear(input, context, family);
    if (family === 'fastener_grid_v1') return fastener(input, context, family);
    return layer(input, context, family);
}
