import type {
    CalculationResult,
    CalculationWarning,
    FieldError,
    NormalizedInput,
    NormalizedObject,
    NormalizedValue,
    ResultMetric,
    RuleProvenance,
} from '../contracts.ts';
import { DRYWALL_SCREW_METRICS, FASTENER_GRID_FORMULA_ID } from '../drywall-screw-identifiers.ts';
import { estimateFastenerGrid, type FastenerGridBreakdown } from '../fastener-grid.ts';
import { calculateMultiArea, rectangleArea, type Rectangle } from '../geometry.ts';
import type { FormulaExecutionContext, FormulaPlugin } from '../plugin.ts';
import { calculateStage8Binding, STAGE8_BINDINGS_BY_FAMILY } from './stage-8-bindings.ts';
import { calculateCostLine, optimizePackages, parseMoneyToMinorUnits } from '../purchasing.ts';
import {
    createCustomDrywallFasteningRule,
    CUSTOM_CEILING_RULE_REF,
    CUSTOM_WALL_RULE_REF,
    drywallRuleProvenance,
    getDrywallFasteningRule,
    type DrywallFasteningRule,
    type DrywallFramingType,
    type DrywallInstallationType,
    USG_CEILING_RULE_REF,
    USG_WALL_RULE_REF,
} from '../rules/drywall-fastening.ts';

const FORMULA_VERSION = '1.0.0';

type SurfaceKind = DrywallInstallationType;
type SurfaceModel = Readonly<{
    kind: SurfaceKind;
    netArea: number;
    sheetCount: number;
    grid: FastenerGridBreakdown;
    rule: DrywallFasteningRule;
    layoutMode: 'dimensions' | 'total_area';
}>;

function isObject(value: unknown): value is NormalizedObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberValue(value: NormalizedValue | undefined): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function formatMetres(value: number): string {
    return String(Number(value.toFixed(6)));
}

function stringValue(value: NormalizedValue | undefined): string | null {
    return typeof value === 'string' ? value : null;
}

function parseRectangles(value: NormalizedValue | undefined): readonly Rectangle[] | null {
    if (value === undefined) return [];
    if (!Array.isArray(value)) return null;
    const rectangles: Rectangle[] = [];
    for (const candidate of value) {
        if (!isObject(candidate)) return null;
        const length = numberValue(candidate.length);
        const width = numberValue(candidate.width);
        if (length === null || width === null) return null;
        rectangles.push({ kind: 'rectangle', length, width });
    }
    return rectangles;
}

function failure(
    context: FormulaExecutionContext,
    errors: readonly FieldError[],
    rules: readonly RuleProvenance[] = [],
    warnings: readonly CalculationWarning[] = [],
): CalculationResult {
    return {
        ok: false,
        calculatorKey: context.calculatorKey,
        formula: { key: FASTENER_GRID_FORMULA_ID, version: FORMULA_VERSION },
        unitSystem: context.unitSystem,
        metrics: [],
        shoppingList: [],
        steps: [],
        assumptions: [],
        warnings,
        errors,
        provenance: {
            formula: { key: FASTENER_GRID_FORMULA_ID, version: FORMULA_VERSION },
            rules,
            materials: [],
        },
    };
}

function fieldError(field: string, code: string, message: string): FieldError {
    return { field, code, message };
}

function resolveRule(
    input: NormalizedInput,
    kind: SurfaceKind,
    framingType: DrywallFramingType,
    sheetThickness: number,
    layers: number,
): Readonly<{ rule?: DrywallFasteningRule; error?: FieldError }> {
    const prefix = kind === 'wall' ? 'wall' : 'ceiling';
    const selected = stringValue(input[`${prefix}_rule`]);
    const framingSpacing = numberValue(input[`${prefix}_framing_spacing`]);
    if (!selected) return { error: fieldError(`${prefix}_rule`, 'rule_required', `Choose a ${kind} fastening rule.`) };
    if (framingSpacing === null) {
        return {
            error: fieldError(
                `${prefix}_framing_spacing`,
                'framing_spacing_required',
                `Enter the actual ${kind} framing spacing.`,
            ),
        };
    }

    const customRef = kind === 'wall' ? CUSTOM_WALL_RULE_REF : CUSTOM_CEILING_RULE_REF;
    if (selected === customRef.key) {
        const fieldSpacing = numberValue(input[`${prefix}_field_spacing`]);
        const edgeSpacing = numberValue(input[`${prefix}_edge_spacing`]);
        if (fieldSpacing === null) {
            return {
                error: fieldError(
                    `${prefix}_field_spacing`,
                    'custom_field_spacing_required',
                    `Enter field screw spacing for the custom ${kind} rule.`,
                ),
            };
        }
        if (edgeSpacing === null) {
            return {
                error: fieldError(
                    `${prefix}_edge_spacing`,
                    'custom_edge_spacing_required',
                    `Enter edge screw spacing for the custom ${kind} rule.`,
                ),
            };
        }
        try {
            return {
                rule: createCustomDrywallFasteningRule({
                    installationType: kind,
                    framingType,
                    framingSpacingMetres: framingSpacing,
                    fieldSpacingMetres: fieldSpacing,
                    edgeSpacingMetres: edgeSpacing,
                    sheetThicknessInches: sheetThickness,
                    layers,
                }),
            };
        } catch {
            return {
                error: fieldError(`${prefix}_rule`, 'invalid_custom_rule', `The custom ${kind} rule is invalid.`),
            };
        }
    }

    const expectedRef = kind === 'wall' ? USG_WALL_RULE_REF : USG_CEILING_RULE_REF;
    if (selected !== expectedRef.key) {
        return {
            error: fieldError(
                `${prefix}_rule`,
                'rule_installation_mismatch',
                `The selected rule is not registered for ${kind} installations.`,
            ),
        };
    }

    let rule: DrywallFasteningRule;
    try {
        rule = getDrywallFasteningRule(expectedRef.key, expectedRef.version);
    } catch {
        return {
            error: fieldError(
                `${prefix}_rule`,
                'rule_schema_invalid',
                `The selected ${kind} preset failed validation.`,
            ),
        };
    }
    if (rule.installationType !== kind) {
        return {
            error: fieldError(`${prefix}_rule`, 'rule_installation_mismatch', `The selected rule is not for ${kind}.`),
        };
    }
    if (!rule.framingApplicability.types.includes(framingType)) {
        return {
            error: fieldError(
                'framing_type',
                'rule_framing_mismatch',
                `The ${kind} preset does not apply to the selected framing type. Choose custom and verify the project rule.`,
            ),
        };
    }
    if (framingSpacing > rule.framingApplicability.maximumSpacingMetres) {
        return {
            error: fieldError(
                `${prefix}_framing_spacing`,
                'rule_framing_spacing_mismatch',
                `The ${kind} framing spacing is outside the sourced preset applicability.`,
            ),
        };
    }
    if (!rule.sheetApplicability.thicknessesInches.includes(sheetThickness)) {
        return {
            error: fieldError(
                'sheet_thickness',
                'rule_sheet_mismatch',
                'The sheet thickness is not supported by the preset.',
            ),
        };
    }
    if (!rule.sheetApplicability.supportedLayers.includes(layers)) {
        return {
            error: fieldError(
                'layers',
                'rule_layer_mismatch',
                'The sourced preset is single-layer only. Use a verified custom rule for a multi-layer estimate.',
            ),
        };
    }
    return { rule };
}

function combineGrids(grids: readonly FastenerGridBreakdown[]): FastenerGridBreakdown {
    return grids.reduce<FastenerGridBreakdown>(
        (total, grid) => ({
            sheetCount: total.sheetCount + grid.sheetCount,
            framingLinesPerSheet: total.framingLinesPerSheet + grid.framingLinesPerSheet * grid.sheetCount,
            fieldLinesPerSheet: total.fieldLinesPerSheet + grid.fieldLinesPerSheet * grid.sheetCount,
            rawEdgePathFasteners: total.rawEdgePathFasteners + grid.rawEdgePathFasteners,
            intraSheetDuplicateAdjustment: total.intraSheetDuplicateAdjustment + grid.intraSheetDuplicateAdjustment,
            edgeFasteners: total.edgeFasteners + grid.edgeFasteners,
            fieldFasteners: total.fieldFasteners + grid.fieldFasteners,
            sharedLongEdges: total.sharedLongEdges + grid.sharedLongEdges,
            sharedShortEdges: total.sharedShortEdges + grid.sharedShortEdges,
            sharedEdgeAdjustment: total.sharedEdgeAdjustment + grid.sharedEdgeAdjustment,
            fastenersBeforeLayers: total.fastenersBeforeLayers + grid.fastenersBeforeLayers,
        }),
        {
            sheetCount: 0,
            framingLinesPerSheet: 0,
            fieldLinesPerSheet: 0,
            rawEdgePathFasteners: 0,
            intraSheetDuplicateAdjustment: 0,
            edgeFasteners: 0,
            fieldFasteners: 0,
            sharedLongEdges: 0,
            sharedShortEdges: 0,
            sharedEdgeAdjustment: 0,
            fastenersBeforeLayers: 0,
        },
    );
}

function buildSurface(
    input: NormalizedInput,
    kind: SurfaceKind,
    mode: 'dimensions' | 'total_area',
    sheetLength: number,
    sheetWidth: number,
    rule: DrywallFasteningRule,
): Readonly<{ model?: SurfaceModel; error?: FieldError }> {
    const prefix = kind === 'wall' ? 'wall' : 'ceiling';
    const framingSpacing = numberValue(input[`${prefix}_framing_spacing`]);
    if (framingSpacing === null) {
        return {
            error: fieldError(`${prefix}_framing_spacing`, 'framing_spacing_required', 'Framing spacing is required.'),
        };
    }
    if (sheetWidth < framingSpacing) {
        return {
            error: fieldError(
                `${prefix}_framing_spacing`,
                'no_framing_lines',
                'The sheet width is too small to form a supported framing interval at this spacing.',
            ),
        };
    }

    const sheetArea = sheetLength * sheetWidth;
    let netArea: number;
    let grids: FastenerGridBreakdown[];
    if (mode === 'dimensions') {
        const included = parseRectangles(input[`${prefix}_areas`]);
        const openings = parseRectangles(input[`${prefix}_openings`]);
        if (!included || included.length === 0) {
            return {
                error: fieldError(
                    `${prefix}_areas`,
                    'surface_dimensions_required',
                    `Add at least one ${kind} surface.`,
                ),
            };
        }
        if (!openings) {
            return { error: fieldError(`${prefix}_openings`, 'invalid_openings', `${kind} openings are invalid.`) };
        }
        let geometry: ReturnType<typeof calculateMultiArea>;
        try {
            geometry = calculateMultiArea(included, openings);
        } catch {
            return {
                error: fieldError(
                    `${prefix}_openings`,
                    'openings_exceed_surface',
                    `${kind} openings cannot exceed the included ${kind} area.`,
                ),
            };
        }
        if (geometry.netArea <= 0) {
            return {
                error: fieldError(
                    `${prefix}_openings`,
                    'net_surface_not_positive',
                    `${kind} openings must be smaller than the included ${kind} area.`,
                ),
            };
        }
        netArea = geometry.netArea;
        const netRatio = geometry.netArea / geometry.grossArea;
        grids = included.map((surface) => {
            const allocatedNetArea = rectangleArea(surface) * netRatio;
            const sheetCount = Math.max(1, optimizePackages(allocatedNetArea, sheetArea).packageCount);
            const layoutColumns = Math.max(1, optimizePackages(surface.width, sheetWidth).packageCount);
            return estimateFastenerGrid({
                sheetLengthMetres: sheetLength,
                sheetWidthMetres: sheetWidth,
                framingSpacingMetres: framingSpacing,
                fieldSpacingMetres: rule.fieldSpacingMetres,
                edgeSpacingMetres: rule.edgeSpacingMetres,
                sheetCount,
                layoutColumns,
            });
        });
    } else {
        const grossArea = numberValue(input[`${prefix}_total_area`]);
        const openingArea = numberValue(input[`${prefix}_openings_area`]) ?? 0;
        if (grossArea === null) {
            return {
                error: fieldError(`${prefix}_total_area`, 'total_surface_area_required', `Enter total ${kind} area.`),
            };
        }
        if (openingArea >= grossArea) {
            return {
                error: fieldError(
                    `${prefix}_openings_area`,
                    'net_surface_not_positive',
                    `${kind} openings must be smaller than total ${kind} area.`,
                ),
            };
        }
        netArea = grossArea - openingArea;
        const sheetCount = optimizePackages(netArea, sheetArea).packageCount;
        grids = [
            estimateFastenerGrid({
                sheetLengthMetres: sheetLength,
                sheetWidthMetres: sheetWidth,
                framingSpacingMetres: framingSpacing,
                fieldSpacingMetres: rule.fieldSpacingMetres,
                edgeSpacingMetres: rule.edgeSpacingMetres,
                sheetCount,
            }),
        ];
    }

    return {
        model: {
            kind,
            netArea,
            sheetCount: grids.reduce((total, grid) => total + grid.sheetCount, 0),
            grid: combineGrids(grids),
            rule,
            layoutMode: mode,
        },
    };
}

function calculate(input: NormalizedInput, context: FormulaExecutionContext): CalculationResult {
    if (context.calculatorKey !== 'drywall_screw')
        return calculateStage8Binding(input, context, FASTENER_GRID_FORMULA_ID);
    const installation = stringValue(input.installation_type);
    const surfaceMode = stringValue(input.surface_mode);
    const sheetLength = numberValue(input.sheet_length);
    const sheetWidth = numberValue(input.sheet_width);
    const sheetThicknessRaw = stringValue(input.sheet_thickness);
    const framingTypeRaw = stringValue(input.framing_type);
    const assemblyType = stringValue(input.assembly_type);
    const layers = numberValue(input.layers);
    const allowancePercentage = numberValue(input.allowance_percentage);
    if (
        (installation !== 'wall' && installation !== 'ceiling' && installation !== 'combined') ||
        (surfaceMode !== 'dimensions' && surfaceMode !== 'total_area') ||
        sheetLength === null ||
        sheetWidth === null ||
        sheetThicknessRaw === null ||
        (framingTypeRaw !== 'wood' && framingTypeRaw !== 'steel' && framingTypeRaw !== 'other') ||
        layers === null ||
        allowancePercentage === null
    ) {
        throw new TypeError(
            'Fastener grid requires normalized installation, surface, sheet, rule, and allowance inputs.',
        );
    }
    if (!Number.isSafeInteger(layers)) {
        return failure(context, [
            fieldError('layers', 'layers_not_integer', 'Number of layers must be a whole number.'),
        ]);
    }
    if (assemblyType === 'special_or_tested') {
        return failure(context, [
            fieldError(
                'assembly_type',
                'unsupported_special_assembly',
                'Fire-rated, tested, and special assemblies require their specific design and cannot use this estimator.',
            ),
        ]);
    }

    const sheetThickness = Number(sheetThicknessRaw);
    const framingType = framingTypeRaw;
    const kinds: readonly SurfaceKind[] = installation === 'combined' ? ['wall', 'ceiling'] : [installation];
    const rules: DrywallFasteningRule[] = [];
    for (const kind of kinds) {
        const resolved = resolveRule(input, kind, framingType, sheetThickness, layers);
        if (!resolved.rule)
            return failure(context, [resolved.error ?? fieldError(`${kind}_rule`, 'invalid_rule', 'Rule is invalid.')]);
        rules.push(resolved.rule);
    }
    const provenance = rules.map(drywallRuleProvenance);

    const surfaces: SurfaceModel[] = [];
    try {
        for (const [index, kind] of kinds.entries()) {
            const rule = rules[index];
            if (!rule) throw new TypeError('Resolved rule is missing.');
            const built = buildSurface(input, kind, surfaceMode, sheetLength, sheetWidth, rule);
            if (!built.model)
                return failure(
                    context,
                    [built.error ?? fieldError(`${kind}_areas`, 'invalid_geometry', 'Geometry is invalid.')],
                    provenance,
                );
            surfaces.push(built.model);
        }
    } catch (error) {
        return failure(
            context,
            [
                fieldError(
                    'sheet_width',
                    'invalid_grid_geometry',
                    error instanceof Error ? error.message : 'The sheet and framing grid cannot be calculated.',
                ),
            ],
            provenance,
        );
    }

    const netArea = surfaces.reduce((total, surface) => total + surface.netArea, 0);
    const estimatedSheets = surfaces.reduce((total, surface) => total + surface.sheetCount, 0);
    const framingLines = surfaces.reduce((total, surface) => total + surface.grid.framingLinesPerSheet, 0) * layers;
    const edgeFasteners = surfaces.reduce((total, surface) => total + surface.grid.edgeFasteners, 0) * layers;
    const fieldFasteners = surfaces.reduce((total, surface) => total + surface.grid.fieldFasteners, 0) * layers;
    const sharedEdgeAdjustment =
        surfaces.reduce((total, surface) => total + surface.grid.sharedEdgeAdjustment, 0) * layers;
    const screwsBeforeAllowance = edgeFasteners + fieldFasteners - sharedEdgeAdjustment;
    const requiredScrews = Math.ceil(screwsBeforeAllowance * (1 + allowancePercentage / 100));
    const allowanceQuantity = requiredScrews - screwsBeforeAllowance;
    if (!Number.isSafeInteger(requiredScrews) || requiredScrews < 1) {
        return failure(
            context,
            [fieldError('allowance_percentage', 'unsafe_result', 'The screw result is outside the supported range.')],
            provenance,
        );
    }

    const packageSize = numberValue(input.screws_per_package);
    const packagePrice = input.package_price;
    const currency = input.currency;
    if (packageSize !== null && !Number.isSafeInteger(packageSize)) {
        return failure(
            context,
            [
                fieldError(
                    'screws_per_package',
                    'package_size_not_integer',
                    'Screws per package must be a whole number.',
                ),
            ],
            provenance,
        );
    }
    if (packagePrice !== undefined && packageSize === null) {
        return failure(
            context,
            [
                fieldError(
                    'screws_per_package',
                    'package_size_required_for_price',
                    'Enter screws per package before adding a package price.',
                ),
            ],
            provenance,
        );
    }

    const warnings: CalculationWarning[] = [
        {
            code: 'estimate_only',
            severity: 'caution',
            message: 'This is a planning estimate, not a code-compliance or assembly approval.',
        },
        ...rules.map((rule) => ({
            code: `${rule.installationType}_rule_verification`,
            severity: 'caution' as const,
            field: `${rule.installationType}_rule`,
            message: rule.warning,
        })),
    ];
    if (surfaceMode === 'total_area') {
        warnings.push({
            code: 'total_area_layout_estimate',
            severity: 'info',
            field: 'surface_mode',
            message:
                'Total-area mode cannot recover joint topology; the estimate conservatively retains separate edge-fastener rows for every sheet.',
        });
    }
    if (rules.some((rule) => rule.status === 'custom')) {
        warnings.push({
            code: 'custom_rule_unverified',
            severity: 'caution',
            message: 'Custom rule values are user supplied and have not been independently verified.',
        });
    }
    if (allowancePercentage === 0) {
        warnings.push({
            code: 'zero_allowance',
            severity: 'info',
            field: 'allowance_percentage',
            message: 'No screw allowance was added; confirm that 0% matches the project plan.',
        });
    }

    let packageCount: number | undefined;
    let purchaseQuantity = requiredScrews;
    let estimatedCost: ReturnType<typeof calculateCostLine>['total'] | undefined;
    if (packageSize !== null) {
        const packagePlan = optimizePackages(requiredScrews, packageSize);
        packageCount = packagePlan.packageCount;
        purchaseQuantity = packagePlan.purchaseQuantity;
        if (packagePrice !== undefined) {
            if (typeof packagePrice !== 'string' || typeof currency !== 'string') {
                return failure(
                    context,
                    [
                        fieldError(
                            'currency',
                            'currency_required_for_price',
                            'Enter a currency code with package price.',
                        ),
                    ],
                    provenance,
                    warnings,
                );
            }
            try {
                estimatedCost = calculateCostLine(
                    'drywall_screw_packages',
                    'Drywall screw packages',
                    packageCount,
                    parseMoneyToMinorUnits(packagePrice, currency),
                ).total;
            } catch (error) {
                return failure(
                    context,
                    [
                        fieldError(
                            'package_price',
                            'invalid_price_precision',
                            error instanceof Error ? error.message : 'Package price is invalid.',
                        ),
                    ],
                    provenance,
                    warnings,
                );
            }
        }
    }
    if (currency !== undefined && packagePrice === undefined) {
        warnings.push({
            code: 'currency_without_price',
            severity: 'info',
            field: 'currency',
            message: 'Currency is unused because no package price was entered.',
        });
    }

    const metrics: ResultMetric[] = [
        {
            key: DRYWALL_SCREW_METRICS.netArea,
            label: 'Net drywall area',
            value: netArea,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
        {
            key: DRYWALL_SCREW_METRICS.estimatedSheets,
            label: 'Estimated sheets used by the model',
            value: estimatedSheets,
            unit: 'each',
            precision: 'whole_item_up',
        },
        {
            key: DRYWALL_SCREW_METRICS.framingLines,
            label: 'Framing-line instances across layers',
            value: framingLines,
            unit: 'each',
            precision: 'whole_item_up',
        },
        {
            key: DRYWALL_SCREW_METRICS.edgeFasteners,
            label: 'Unique edge fasteners across layers',
            value: edgeFasteners,
            unit: 'each',
            precision: 'whole_item_up',
        },
        {
            key: DRYWALL_SCREW_METRICS.fieldFasteners,
            label: 'Field fasteners across layers',
            value: fieldFasteners,
            unit: 'each',
            precision: 'whole_item_up',
        },
        {
            key: DRYWALL_SCREW_METRICS.sharedEdgeAdjustment,
            label: 'Shared-joint same-coordinate adjustment',
            value: sharedEdgeAdjustment,
            unit: 'each',
            precision: 'whole_item_up',
        },
        {
            key: DRYWALL_SCREW_METRICS.screwsBeforeAllowance,
            label: 'Screws before allowance',
            value: screwsBeforeAllowance,
            unit: 'each',
            precision: 'whole_item_up',
        },
        {
            key: DRYWALL_SCREW_METRICS.allowanceQuantity,
            label: 'Allowance quantity',
            value: allowanceQuantity,
            unit: 'each',
            precision: 'whole_item_up',
        },
        {
            key: DRYWALL_SCREW_METRICS.requiredScrews,
            label: 'Estimated screws required',
            value: requiredScrews,
            unit: 'each',
            precision: 'whole_item_up',
        },
    ];
    if (packageCount !== undefined) {
        metrics.push({
            key: DRYWALL_SCREW_METRICS.packageCount,
            label: 'Packages required',
            value: packageCount,
            unit: 'package',
            precision: 'whole_package_up',
        });
    }
    if (estimatedCost) {
        metrics.push({
            key: DRYWALL_SCREW_METRICS.totalCost,
            label: 'Estimated total cost',
            value: estimatedCost.minorUnits,
            unit: 'currency_minor',
            currency: estimatedCost.currency,
            precision: 'currency_minor_unit',
        });
    }

    const steps = surfaces.flatMap((surface) => [
        `${surface.kind === 'wall' ? 'Wall' : 'Ceiling'}: ${surface.sheetCount} sheet(s); ${surface.grid.framingLinesPerSheet} framing-line instances; ${surface.grid.edgeFasteners} unique edge fasteners; ${surface.grid.fieldFasteners} field fasteners; ${surface.grid.sharedLongEdges + surface.grid.sharedShortEdges} modeled sheet joint(s); ${surface.grid.sharedEdgeAdjustment} same-coordinate shared-joint deductions before layers.`,
        `${surface.kind === 'wall' ? 'Wall' : 'Ceiling'} rule: ${surface.rule.key} v${surface.rule.version}; field ${formatMetres(surface.rule.fieldSpacingMetres)} m; edge ${formatMetres(surface.rule.edgeSpacingMetres)} m.`,
    ]);
    steps.push(
        'Subtract openings from included area and estimate whole sheets separately for each entered surface.',
        'Count framing lines across sheet width, count each sheet-edge row separately, and count field points on interior framing lines.',
        'Count each sheet corner once where long- and short-edge paths meet; adjacent panels retain separate edge rows even when they share framing.',
        'Apply only same-coordinate shared-joint deductions; ordinary adjacent panel joints contribute zero deductions in this model.',
        `Apply the explicit ${allowancePercentage}% allowance and round up to whole screws.`,
    );
    if (packageCount !== undefined) steps.push('Round the screw estimate up to whole user-specified packages.');

    return {
        ok: true,
        calculatorKey: context.calculatorKey,
        formula: { key: FASTENER_GRID_FORMULA_ID, version: FORMULA_VERSION },
        unitSystem: context.unitSystem,
        metrics,
        shoppingList: [
            {
                key: 'drywall_screws',
                label: 'Drywall screws',
                requiredQuantity: requiredScrews,
                purchaseQuantity,
                unit: 'each',
                ...(packageCount !== undefined ? { packageCount } : {}),
                ...(estimatedCost ? { estimatedCost } : {}),
            },
        ],
        steps,
        assumptions: [
            'Results are estimates based on full rectangular sheets; cut reuse, staggered joints, waste, backing, floating corners, and fastening sequence can change actual quantity.',
            'Dimension mode allocates opening area proportionally across entered surfaces and reports row-by-row sheet-joint topology without merging the two panel-edge fastener rows.',
            'Total-area mode cannot infer sheet-joint topology and conservatively retains every estimated sheet edge row.',
            'For sourced presets, screws along adjacent panel edges remain distinct because each is placed back from its own panel edge; sharing framing does not make them the same fastener.',
            `The entered ${layers}-layer count multiplies the complete grid for every layer; special layer-specific patterns require a verified custom design.`,
            `The ${allowancePercentage}% allowance was entered explicitly; no hidden allowance is applied.`,
        ],
        warnings,
        errors: [],
        provenance: {
            formula: { key: FASTENER_GRID_FORMULA_ID, version: FORMULA_VERSION },
            rules: provenance,
            materials: [],
        },
    };
}

export const FASTENER_GRID_FORMULA: FormulaPlugin = {
    key: FASTENER_GRID_FORMULA_ID,
    version: FORMULA_VERSION,
    sourceFile: 'resources/js/calculator/formulas/fastener-grid-v1.ts',
    inputKeys: [
        'installation_type',
        'surface_mode',
        'wall_areas',
        'wall_openings',
        'wall_total_area',
        'wall_openings_area',
        'ceiling_areas',
        'ceiling_openings',
        'ceiling_total_area',
        'ceiling_openings_area',
        'sheet_length',
        'sheet_width',
        'sheet_thickness',
        'framing_type',
        'assembly_type',
        'layers',
        'wall_rule',
        'ceiling_rule',
        'wall_framing_spacing',
        'wall_field_spacing',
        'wall_edge_spacing',
        'ceiling_framing_spacing',
        'ceiling_field_spacing',
        'ceiling_edge_spacing',
        'allowance_percentage',
        'screws_per_package',
        'package_price',
        'currency',
    ],
    outputMetricKeys: [
        DRYWALL_SCREW_METRICS.netArea,
        DRYWALL_SCREW_METRICS.estimatedSheets,
        DRYWALL_SCREW_METRICS.framingLines,
        DRYWALL_SCREW_METRICS.edgeFasteners,
        DRYWALL_SCREW_METRICS.fieldFasteners,
        DRYWALL_SCREW_METRICS.sharedEdgeAdjustment,
        DRYWALL_SCREW_METRICS.screwsBeforeAllowance,
        DRYWALL_SCREW_METRICS.allowanceQuantity,
        DRYWALL_SCREW_METRICS.requiredScrews,
    ],
    optionalOutputMetricKeys: [DRYWALL_SCREW_METRICS.packageCount, DRYWALL_SCREW_METRICS.totalCost],
    bindings: STAGE8_BINDINGS_BY_FAMILY.fastener_grid_v1,
    calculate,
};
