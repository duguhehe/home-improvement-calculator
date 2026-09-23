import type {
    CalculationResult,
    CalculationWarning,
    FieldError,
    NormalizedInput,
    NormalizedObject,
    NormalizedValue,
    ResultMetric,
    RuleProvenance,
    ShoppingListItem,
    UnitCode,
    VisualizationObject,
} from '../contracts.ts';
import { calculateMultiArea, type Rectangle } from '../geometry.ts';
import { LAYER_VOLUME_FORMULA_ID, PAVER_BASE_METRICS, PAVER_BASE_VISUALIZATION_ID } from '../paver-base-identifiers.ts';
import type { FormulaExecutionContext, FormulaPlugin } from '../plugin.ts';
import { calculateStage8Binding, STAGE8_BINDINGS_BY_FAMILY } from './stage-8-bindings.ts';
import { calculateCostLine, optimizePackages, parseMoneyToMinorUnits } from '../purchasing.ts';
import {
    BELGARD_BASE_REFERENCE_REF,
    BELGARD_BEDDING_REFERENCE_REF,
    createCustomPaverLayerRule,
    CUSTOM_BASE_RULE_REF,
    CUSTOM_BEDDING_RULE_REF,
    getPaverLayerRule,
    paverLayerRuleProvenance,
    type PaverApplicationType,
    type PaverLayerRule,
    type PaverLayerType,
} from '../rules/paver-layers.ts';
import { convertUnit, fromSi } from '../units.ts';

const FORMULA_VERSION = '1.0.0';
const VOLUME_PRICE_UNITS = ['l', 'm3', 'ft3', 'yd3'] as const;
const MASS_PRICE_UNITS = ['kg', 'lb', 'us_ton'] as const;

type PurchaseMethod = 'none' | 'bulk_volume' | 'bulk_mass' | 'volume_package' | 'mass_package';

type LayerInput = Readonly<{
    index: number;
    key: PaverLayerType;
    enabled: boolean;
    materialLabel: string;
    ruleKey?: string;
    depthConfirmed?: boolean;
    compactedDepth?: number;
    looseVolumeMultiplier?: number;
    wastePercentage?: number;
    density?: number;
    densityBasis?: string;
    purchaseMethod?: PurchaseMethod;
    volumePerPackage?: number;
    massPerPackage?: number;
    unitPrice?: string;
    priceUnit?: string;
    currency?: string;
}>;

type LayerComputation = Readonly<{
    input: LayerInput;
    rule: PaverLayerRule;
    compactedVolume: number;
    looseVolume: number;
    wasteVolume: number;
    purchaseVolume: number;
    purchaseMass?: number;
    packageCount?: number;
    shoppingItem: ShoppingListItem;
    estimatedCostMinor?: number;
    currency?: string;
}>;

function isObject(value: unknown): value is NormalizedObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: NormalizedValue | undefined): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function stringValue(value: NormalizedValue | undefined): string | undefined {
    return typeof value === 'string' ? value : undefined;
}

function parseRectangles(value: NormalizedValue | undefined): readonly Rectangle[] | null {
    if (!Array.isArray(value)) return null;
    const rectangles: Rectangle[] = [];
    for (const candidate of value) {
        if (!isObject(candidate)) return null;
        const length = finiteNumber(candidate.length);
        const width = finiteNumber(candidate.width);
        if (length === undefined || width === undefined) return null;
        rectangles.push({ kind: 'rectangle', length, width });
    }
    return rectangles;
}

function parseLayers(value: NormalizedValue | undefined): readonly LayerInput[] | null {
    if (!Array.isArray(value)) return null;
    const layers: LayerInput[] = [];
    for (const [index, candidate] of value.entries()) {
        if (!isObject(candidate)) return null;
        const key = stringValue(candidate.key);
        const enabled = candidate.enabled;
        const materialLabel = stringValue(candidate.material_label);
        if ((key !== 'aggregate_base' && key !== 'bedding_layer') || typeof enabled !== 'boolean' || !materialLabel) {
            return null;
        }
        layers.push({
            index,
            key,
            enabled,
            materialLabel,
            ruleKey: stringValue(candidate.rule_key),
            depthConfirmed: typeof candidate.depth_confirmed === 'boolean' ? candidate.depth_confirmed : undefined,
            compactedDepth: finiteNumber(candidate.compacted_depth),
            looseVolumeMultiplier: finiteNumber(candidate.loose_volume_multiplier),
            wastePercentage: finiteNumber(candidate.waste_percentage),
            density: finiteNumber(candidate.purchase_bulk_density),
            densityBasis: stringValue(candidate.density_basis),
            purchaseMethod: stringValue(candidate.purchase_method) as PurchaseMethod | undefined,
            volumePerPackage: finiteNumber(candidate.volume_per_package),
            massPerPackage: finiteNumber(candidate.mass_per_package),
            unitPrice: stringValue(candidate.unit_price),
            priceUnit: stringValue(candidate.price_unit),
            currency: stringValue(candidate.currency),
        });
    }
    return layers;
}

function failure(
    context: FormulaExecutionContext,
    errors: readonly FieldError[],
    warnings: readonly CalculationWarning[] = [],
    rules: readonly RuleProvenance[] = [],
): CalculationResult {
    return {
        ok: false,
        calculatorKey: context.calculatorKey,
        formula: { key: LAYER_VOLUME_FORMULA_ID, version: FORMULA_VERSION },
        unitSystem: context.unitSystem,
        metrics: [],
        shoppingList: [],
        steps: [],
        assumptions: [],
        warnings,
        errors,
        provenance: {
            formula: { key: LAYER_VOLUME_FORMULA_ID, version: FORMULA_VERSION },
            rules,
            materials: [],
        },
    };
}

function resolveRule(layer: LayerInput, applicationType: PaverApplicationType): PaverLayerRule | FieldError {
    const field = `layers.${layer.index}.rule_key`;
    if (!layer.ruleKey || layer.compactedDepth === undefined) {
        return {
            field,
            code: 'layer_configuration_incomplete',
            message: `${layer.materialLabel} configuration is incomplete.`,
        };
    }
    let rule: PaverLayerRule;
    if (layer.ruleKey === CUSTOM_BASE_RULE_REF.key || layer.ruleKey === CUSTOM_BEDDING_RULE_REF.key) {
        const expectedCustom = layer.key === 'aggregate_base' ? CUSTOM_BASE_RULE_REF.key : CUSTOM_BEDDING_RULE_REF.key;
        if (layer.ruleKey !== expectedCustom) {
            return {
                field,
                code: 'rule_layer_mismatch',
                message: `The selected reference does not apply to ${layer.materialLabel}.`,
            };
        }
        rule = createCustomPaverLayerRule(layer.key, applicationType, layer.compactedDepth);
    } else {
        const expected = layer.key === 'aggregate_base' ? BELGARD_BASE_REFERENCE_REF : BELGARD_BEDDING_REFERENCE_REF;
        if (layer.ruleKey !== expected.key) {
            return {
                field,
                code: 'unknown_rule',
                message: `The selected ${layer.materialLabel} reference is unavailable.`,
            };
        }
        try {
            rule = getPaverLayerRule(expected.key, expected.version);
        } catch {
            return {
                field,
                code: 'invalid_rule_schema',
                message: `The selected ${layer.materialLabel} reference failed schema validation.`,
            };
        }
    }
    if (rule.layerType !== layer.key) {
        return {
            field,
            code: 'rule_layer_mismatch',
            message: `The selected reference does not apply to ${layer.materialLabel}.`,
        };
    }
    if (!rule.applicationTypes.includes(applicationType)) {
        return {
            field,
            code: 'rule_application_mismatch',
            message: `The selected ${layer.materialLabel} reference does not apply to ${applicationType} projects. Choose custom inputs and verify the design.`,
        };
    }
    if (rule.userConfirmationRequired && layer.depthConfirmed !== true) {
        return {
            field: `layers.${layer.index}.depth_confirmed`,
            code: 'depth_confirmation_required',
            message: `Confirm the final compacted depth for ${layer.materialLabel}.`,
        };
    }
    if (rule.status === 'published') {
        if (layer.compactedDepth < rule.compactedDepth.minimumMetres - Number.EPSILON) {
            return {
                field: `layers.${layer.index}.compacted_depth`,
                code: 'depth_below_reference',
                message: `${layer.materialLabel} depth is below the selected reference. Choose custom inputs instead of silently overriding the reference.`,
            };
        }
        if (
            rule.compactedDepth.kind === 'range' &&
            rule.compactedDepth.maximumMetres !== undefined &&
            layer.compactedDepth > rule.compactedDepth.maximumMetres + Number.EPSILON
        ) {
            return {
                field: `layers.${layer.index}.compacted_depth`,
                code: 'depth_above_reference',
                message: `${layer.materialLabel} depth is above the selected reference range. Choose custom inputs for this project-specific value.`,
            };
        }
    }
    return rule;
}

function priceError(field: string, code: string, message: string): FieldError {
    return { field, code, message };
}

function calculateLayerPurchase(
    layer: LayerInput,
    purchaseVolume: number,
    purchaseMass: number | undefined,
): Readonly<{
    shoppingItem?: ShoppingListItem;
    packageCount?: number;
    costMinor?: number;
    currency?: string;
    error?: FieldError;
    warning?: CalculationWarning;
}> {
    const method = layer.purchaseMethod;
    if (!method) {
        return {
            error: priceError(
                `layers.${layer.index}.purchase_method`,
                'purchase_method_required',
                'Choose a purchase method.',
            ),
        };
    }
    if ((method === 'bulk_mass' || method === 'mass_package') && purchaseMass === undefined) {
        return {
            error: priceError(
                `layers.${layer.index}.purchase_bulk_density`,
                'density_required_for_mass',
                `${layer.materialLabel} needs a supplier-confirmed purchase/loose bulk density for mass-based purchasing.`,
            ),
        };
    }

    let requiredQuantity = purchaseVolume;
    let purchaseQuantity = purchaseVolume;
    let unit: UnitCode = 'm3';
    let packageCount: number | undefined;
    if (method === 'bulk_mass') {
        requiredQuantity = purchaseMass as number;
        purchaseQuantity = purchaseMass as number;
        unit = 'kg';
    } else if (method === 'mass_package') {
        if (layer.massPerPackage === undefined) {
            return {
                error: priceError(
                    `layers.${layer.index}.mass_per_package`,
                    'package_capacity_required',
                    'Enter the mass in each package.',
                ),
            };
        }
        const plan = optimizePackages(purchaseMass as number, layer.massPerPackage);
        requiredQuantity = plan.requiredQuantity;
        purchaseQuantity = plan.purchaseQuantity;
        packageCount = plan.packageCount;
        unit = 'kg';
    } else if (method === 'volume_package') {
        if (layer.volumePerPackage === undefined) {
            return {
                error: priceError(
                    `layers.${layer.index}.volume_per_package`,
                    'package_capacity_required',
                    'Enter the volume in each package.',
                ),
            };
        }
        const plan = optimizePackages(purchaseVolume, layer.volumePerPackage);
        requiredQuantity = plan.requiredQuantity;
        purchaseQuantity = plan.purchaseQuantity;
        packageCount = plan.packageCount;
    }

    let costMinor: number | undefined;
    let currency: string | undefined;
    if (layer.unitPrice !== undefined) {
        if (!layer.currency) {
            return {
                error: priceError(
                    `layers.${layer.index}.currency`,
                    'currency_required_for_price',
                    'Enter a currency code with the price.',
                ),
            };
        }
        if (!layer.priceUnit) {
            return {
                error: priceError(
                    `layers.${layer.index}.price_unit`,
                    'price_unit_required',
                    'Choose the unit used by the price.',
                ),
            };
        }
        let costQuantity: number;
        if (method === 'bulk_volume') {
            if (!VOLUME_PRICE_UNITS.includes(layer.priceUnit as (typeof VOLUME_PRICE_UNITS)[number])) {
                return {
                    error: priceError(
                        `layers.${layer.index}.price_unit`,
                        'price_basis_mismatch',
                        'Bulk-volume prices require a volume unit.',
                    ),
                };
            }
            costQuantity = convertUnit(purchaseVolume, 'm3', layer.priceUnit as UnitCode);
        } else if (method === 'bulk_mass') {
            if (!MASS_PRICE_UNITS.includes(layer.priceUnit as (typeof MASS_PRICE_UNITS)[number])) {
                return {
                    error: priceError(
                        `layers.${layer.index}.price_unit`,
                        'price_basis_mismatch',
                        'Bulk-mass prices require a mass unit.',
                    ),
                };
            }
            costQuantity = convertUnit(purchaseMass as number, 'kg', layer.priceUnit as UnitCode);
        } else if (method === 'volume_package' || method === 'mass_package') {
            if (layer.priceUnit !== 'package') {
                return {
                    error: priceError(
                        `layers.${layer.index}.price_unit`,
                        'price_basis_mismatch',
                        'Package prices must use the package unit.',
                    ),
                };
            }
            costQuantity = packageCount as number;
        } else {
            return {
                error: priceError(
                    `layers.${layer.index}.unit_price`,
                    'price_without_purchase_basis',
                    'Choose a purchase basis before entering a price.',
                ),
            };
        }
        try {
            const price = parseMoneyToMinorUnits(layer.unitPrice, layer.currency);
            const cost = calculateCostLine(`${layer.key}_cost`, layer.materialLabel, costQuantity, price).total;
            costMinor = cost.minorUnits;
            currency = cost.currency;
        } catch (error) {
            return {
                error: priceError(
                    `layers.${layer.index}.unit_price`,
                    'invalid_price_precision',
                    error instanceof Error ? error.message : 'The unit price is invalid.',
                ),
            };
        }
    } else if (layer.currency || layer.priceUnit) {
        return {
            warning: {
                code: 'price_details_without_price',
                severity: 'info',
                field: `layers.${layer.index}.unit_price`,
                message: `${layer.materialLabel} currency or price unit is unused because no price was entered.`,
            },
            shoppingItem: {
                key: `paver_base_${layer.key}`,
                label: layer.materialLabel,
                requiredQuantity,
                purchaseQuantity,
                unit,
                ...(packageCount !== undefined ? { packageCount } : {}),
            },
            packageCount,
        };
    }

    return {
        shoppingItem: {
            key: `paver_base_${layer.key}`,
            label: layer.materialLabel,
            requiredQuantity,
            purchaseQuantity,
            unit,
            ...(packageCount !== undefined ? { packageCount } : {}),
            ...(costMinor !== undefined && currency ? { estimatedCost: { minorUnits: costMinor, currency } } : {}),
        },
        packageCount,
        costMinor,
        currency,
    };
}

function layerMetricSet(computation: LayerComputation): readonly ResultMetric[] {
    const metricKeys =
        computation.input.key === 'aggregate_base' ? PAVER_BASE_METRICS.aggregateBase : PAVER_BASE_METRICS.beddingLayer;
    const input = computation.input;
    const metrics: ResultMetric[] = [
        {
            key: metricKeys.depth,
            label: `${input.materialLabel} compacted depth`,
            value: input.compactedDepth as number,
            unit: 'm',
            displayUnits: { imperial: 'in', metric: 'mm' },
            precision: 'length_practical',
        },
        {
            key: metricKeys.compactedVolume,
            label: `${input.materialLabel} compacted volume`,
            value: computation.compactedVolume,
            unit: 'm3',
            displayUnits: { imperial: 'yd3', metric: 'm3' },
            precision: 'volume_practical',
        },
        {
            key: metricKeys.looseMultiplier,
            label: `${input.materialLabel} loose-volume multiplier`,
            value: input.looseVolumeMultiplier as number,
            unit: 'ratio',
            precision: 'ratio_practical',
        },
        {
            key: metricKeys.looseVolume,
            label: `${input.materialLabel} loose volume`,
            value: computation.looseVolume,
            unit: 'm3',
            displayUnits: { imperial: 'yd3', metric: 'm3' },
            precision: 'volume_practical',
        },
        {
            key: metricKeys.wasteVolume,
            label: `${input.materialLabel} waste quantity`,
            value: computation.wasteVolume,
            unit: 'm3',
            displayUnits: { imperial: 'yd3', metric: 'm3' },
            precision: 'volume_practical',
        },
        {
            key: metricKeys.purchaseVolume,
            label: `${input.materialLabel} purchase volume`,
            value: computation.purchaseVolume,
            unit: 'm3',
            displayUnits: { imperial: 'yd3', metric: 'm3' },
            precision: 'volume_practical',
        },
    ];
    if (input.density !== undefined) {
        metrics.push({
            key: metricKeys.density,
            label: `${input.materialLabel} purchase bulk density`,
            value: input.density,
            unit: 'kg_m3',
            displayUnits: { imperial: 'lb_ft3', metric: 'kg_m3' },
            precision: 'volume_practical',
        });
    }
    if (computation.purchaseMass !== undefined) {
        metrics.push({
            key: metricKeys.purchaseMass,
            label: `${input.materialLabel} purchase mass`,
            value: computation.purchaseMass,
            unit: 'kg',
            displayUnits: { imperial: 'us_ton', metric: 'kg' },
            precision: 'volume_practical',
        });
    }
    if (computation.packageCount !== undefined) {
        metrics.push({
            key: metricKeys.packageCount,
            label: `${input.materialLabel} packages to buy`,
            value: computation.packageCount,
            unit: 'package',
            precision: 'whole_package_up',
        });
    }
    if (computation.estimatedCostMinor !== undefined && computation.currency) {
        metrics.push({
            key: metricKeys.cost,
            label: `${input.materialLabel} estimated cost`,
            value: computation.estimatedCostMinor,
            unit: 'currency_minor',
            currency: computation.currency,
            precision: 'currency_minor_unit',
        });
    }
    return metrics;
}

function calculate(input: NormalizedInput, context: FormulaExecutionContext): CalculationResult {
    if (context.calculatorKey !== 'paver_base') return calculateStage8Binding(input, context, LAYER_VOLUME_FORMULA_ID);
    const projectType = stringValue(input.project_type) as PaverApplicationType | undefined;
    const includedAreas = parseRectangles(input.included_areas);
    const excludedAreas = parseRectangles(input.excluded_areas);
    const layers = parseLayers(input.layers);
    if (!projectType || !includedAreas?.length || !excludedAreas || !layers)
        throw new TypeError('Layer volume requires normalized project geometry and material layers.');

    let geometry: ReturnType<typeof calculateMultiArea>;
    try {
        geometry = calculateMultiArea(includedAreas, excludedAreas);
    } catch {
        return failure(context, [
            {
                field: 'excluded_areas',
                code: 'exclusions_exceed_included_area',
                message: 'Excluded areas cannot exceed the total included project area.',
            },
        ]);
    }
    if (geometry.netArea <= 0)
        return failure(context, [
            {
                field: 'excluded_areas',
                code: 'net_area_not_positive',
                message: 'Included project area must remain greater than excluded area.',
            },
        ]);
    const enabledLayers = layers.filter((layer) => layer.enabled);
    if (enabledLayers.length === 0)
        return failure(context, [
            { field: 'layers', code: 'layer_required', message: 'Enable at least one material layer.' },
        ]);

    const warnings: CalculationWarning[] = [];
    if (projectType === 'driveway')
        warnings.push({
            code: 'driveway_design_required',
            severity: 'caution',
            field: 'project_type',
            message:
                'Driveways and other vehicle loads need a project-specific section based on soil, drainage, climate, and loading.',
        });
    if (projectType === 'custom')
        warnings.push({
            code: 'custom_application',
            severity: 'caution',
            field: 'project_type',
            message: 'Custom applications require project-specific verification; no reference depth is assumed.',
        });

    const computations: LayerComputation[] = [];
    const errors: FieldError[] = [];
    const ruleProvenance: RuleProvenance[] = [];
    for (const layer of enabledLayers) {
        if (
            layer.compactedDepth === undefined ||
            layer.looseVolumeMultiplier === undefined ||
            layer.wastePercentage === undefined
        ) {
            errors.push({
                field: `layers.${layer.index}`,
                code: 'layer_configuration_incomplete',
                message: `${layer.materialLabel} configuration is incomplete.`,
            });
            continue;
        }
        const resolved = resolveRule(layer, projectType);
        if ('code' in resolved) {
            errors.push(resolved);
            continue;
        }
        const rule = resolved;
        ruleProvenance.push(paverLayerRuleProvenance(rule));
        if (layer.looseVolumeMultiplier === 1)
            warnings.push({
                code: 'no_loose_volume_allowance',
                severity: 'caution',
                field: `layers.${layer.index}.loose_volume_multiplier`,
                message: `${layer.materialLabel} uses 1.00, so no extra loose volume is included for compaction or handling.`,
            });
        if (layer.wastePercentage > 25)
            warnings.push({
                code: 'unusually_high_waste',
                severity: 'caution',
                field: `layers.${layer.index}.waste_percentage`,
                message: `${layer.materialLabel} waste is unusually high; confirm the entered percentage.`,
            });
        const unrealistic =
            layer.key === 'aggregate_base'
                ? layer.compactedDepth < 0.0508 || layer.compactedDepth > 0.3048
                : layer.compactedDepth < 0.0127 || layer.compactedDepth > 0.0508;
        if (unrealistic)
            warnings.push({
                code: 'unusual_layer_depth',
                severity: 'caution',
                field: `layers.${layer.index}.compacted_depth`,
                message: `${layer.materialLabel} depth is outside the calculator's common residential review range; verify the section.`,
            });
        if (rule.status === 'custom')
            warnings.push({
                code: 'custom_depth_unverified',
                severity: 'caution',
                field: `layers.${layer.index}.rule_key`,
                message: `${layer.materialLabel} uses a custom, unverified depth reference.`,
            });
        if (layer.density !== undefined && layer.densityBasis !== 'purchase_loose_bulk') {
            errors.push({
                field: `layers.${layer.index}.density_basis`,
                code: 'density_basis_mismatch',
                message: `${layer.materialLabel} density must describe the purchase/loose bulk state used by this estimate.`,
            });
            continue;
        }
        const compactedVolume = geometry.netArea * layer.compactedDepth;
        const looseVolume = compactedVolume * layer.looseVolumeMultiplier;
        const wasteVolume = looseVolume * (layer.wastePercentage / 100);
        const purchaseVolume = looseVolume + wasteVolume;
        const purchaseMass = layer.density === undefined ? undefined : purchaseVolume * layer.density;
        const purchase = calculateLayerPurchase(layer, purchaseVolume, purchaseMass);
        if (purchase.error) {
            errors.push(purchase.error);
            continue;
        }
        if (purchase.warning) warnings.push(purchase.warning);
        computations.push({
            input: layer,
            rule,
            compactedVolume,
            looseVolume,
            wasteVolume,
            purchaseVolume,
            ...(purchaseMass !== undefined ? { purchaseMass } : {}),
            ...(purchase.packageCount !== undefined ? { packageCount: purchase.packageCount } : {}),
            shoppingItem: purchase.shoppingItem as ShoppingListItem,
            ...(purchase.costMinor !== undefined ? { estimatedCostMinor: purchase.costMinor } : {}),
            ...(purchase.currency ? { currency: purchase.currency } : {}),
        });
    }
    if (errors.length > 0) return failure(context, errors, warnings, ruleProvenance);

    const currencies = [...new Set(computations.flatMap((layer) => (layer.currency ? [layer.currency] : [])))];
    const pricedCount = computations.filter((layer) => layer.estimatedCostMinor !== undefined).length;
    const costStatus =
        pricedCount === 0
            ? 'not_provided'
            : pricedCount < computations.length
              ? 'partial'
              : currencies.length === 1
                ? 'complete'
                : 'per_layer_only';
    if (currencies.length > 1)
        warnings.push({
            code: 'mixed_currencies',
            severity: 'caution',
            message: 'Layer costs use different currencies, so no combined total is shown.',
        });
    const totalCost =
        pricedCount > 0 && currencies.length === 1
            ? computations.reduce((total, layer) => total + (layer.estimatedCostMinor ?? 0), 0)
            : undefined;
    if (totalCost !== undefined && !Number.isSafeInteger(totalCost))
        return failure(
            context,
            [
                {
                    field: 'layers',
                    code: 'cost_out_of_range',
                    message: 'Combined cost exceeds the supported minor-unit range.',
                },
            ],
            warnings,
            ruleProvenance,
        );

    const totalDepth = computations.reduce((total, layer) => total + (layer.input.compactedDepth as number), 0);
    const metrics: ResultMetric[] = [
        {
            key: PAVER_BASE_METRICS.grossArea,
            label: 'Gross included area',
            value: geometry.grossArea,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
        {
            key: PAVER_BASE_METRICS.excludedArea,
            label: 'Excluded area',
            value: geometry.excludedArea,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
        {
            key: PAVER_BASE_METRICS.netArea,
            label: 'Net project area',
            value: geometry.netArea,
            unit: 'm2',
            displayUnits: { imperial: 'ft2', metric: 'm2' },
            precision: 'area_practical',
        },
        {
            key: PAVER_BASE_METRICS.totalDepth,
            label: 'Total compacted layer depth',
            value: totalDepth,
            unit: 'm',
            displayUnits: { imperial: 'in', metric: 'mm' },
            precision: 'length_practical',
        },
        ...computations.flatMap(layerMetricSet),
    ];
    if (totalCost !== undefined)
        metrics.push({
            key: PAVER_BASE_METRICS.totalCost,
            label: costStatus === 'complete' ? 'Estimated total cost' : 'Estimated partial cost',
            value: totalCost,
            unit: 'currency_minor',
            currency: currencies[0],
            precision: 'currency_minor_unit',
        });

    const visualizationLayers: VisualizationObject[] = computations.map((layer) => ({
        key: layer.input.key,
        label: layer.input.materialLabel,
        compactedDepthMetres: layer.input.compactedDepth as number,
        compactedDepthDisplay:
            context.unitSystem === 'imperial'
                ? fromSi(layer.input.compactedDepth as number, 'in')
                : fromSi(layer.input.compactedDepth as number, 'mm'),
        compactedDepthUnit: context.unitSystem === 'imperial' ? 'in' : 'mm',
        compactedVolumeM3: layer.compactedVolume,
        looseVolumeM3: layer.looseVolume,
        purchaseVolumeM3: layer.purchaseVolume,
        purchaseMethod: layer.input.purchaseMethod as string,
    }));

    return {
        ok: true,
        calculatorKey: context.calculatorKey,
        formula: { key: LAYER_VOLUME_FORMULA_ID, version: FORMULA_VERSION },
        unitSystem: context.unitSystem,
        metrics,
        shoppingList: computations.map((layer) => layer.shoppingItem),
        steps: [
            'Add all included rectangles and subtract all excluded rectangles to get net project area.',
            'For each enabled material layer, multiply net area by the user-confirmed compacted depth.',
            'Multiply compacted volume by that layer’s explicit loose-volume multiplier; this is not a Proctor percentage conversion.',
            'Apply the layer’s waste percentage to loose volume to obtain purchase volume.',
            'When a matching purchase/loose bulk density is supplied, convert purchase volume to purchase mass.',
            'Apply the selected bulk or package purchase basis, rounding packages up with exact-boundary tolerance.',
        ],
        assumptions: [
            'Every included and excluded area is rectangular and receives the same enabled layers.',
            'Compacted design volume, loose material volume, and purchase volume are separate quantities.',
            'Each loose-volume multiplier, waste rate, density, package capacity, and price is explicitly supplied or confirmed by the user.',
            'A 95% Proctor or relative-compaction target is not converted into a 1.05 or 1/0.95 volume multiplier.',
            `Cost status: ${costStatus.replaceAll('_', ' ')}.`,
        ],
        warnings: [
            ...warnings,
            {
                code: 'site_design_verification',
                severity: 'caution',
                message:
                    'This material estimate is not a structural design. Verify soil, drainage, frost, loading, permeable-system, manufacturer, supplier, and local requirements.',
            },
        ],
        errors: [],
        provenance: {
            formula: { key: LAYER_VOLUME_FORMULA_ID, version: FORMULA_VERSION },
            rules: ruleProvenance,
            materials: [],
        },
        visualization: {
            rendererKey: PAVER_BASE_VISUALIZATION_ID,
            data: {
                notToScale: true,
                unitSystem: context.unitSystem,
                netAreaM2: geometry.netArea,
                totalDepthMetres: totalDepth,
                costStatus,
                layers: visualizationLayers,
            },
        },
    };
}

const requiredMetrics = [
    PAVER_BASE_METRICS.grossArea,
    PAVER_BASE_METRICS.excludedArea,
    PAVER_BASE_METRICS.netArea,
    PAVER_BASE_METRICS.totalDepth,
] as const;
const layerMetricKeys = [
    ...Object.values(PAVER_BASE_METRICS.aggregateBase),
    ...Object.values(PAVER_BASE_METRICS.beddingLayer),
    PAVER_BASE_METRICS.totalCost,
] as const;

export const LAYER_VOLUME_FORMULA: FormulaPlugin = {
    key: LAYER_VOLUME_FORMULA_ID,
    version: FORMULA_VERSION,
    sourceFile: 'resources/js/calculator/formulas/layer-volume-v1.ts',
    inputKeys: ['project_type', 'included_areas', 'excluded_areas', 'layers'],
    outputMetricKeys: requiredMetrics,
    optionalOutputMetricKeys: layerMetricKeys,
    bindings: STAGE8_BINDINGS_BY_FAMILY.layer_volume_v1,
    calculate,
};
