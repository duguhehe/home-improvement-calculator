export type UnitSystem = 'imperial' | 'metric';

export type VersionRef = Readonly<{
    key: string;
    version: string;
    sourceId?: string;
}>;

export type FormulaRef = VersionRef;

export type PrecisionPolicyKey =
    | 'whole_item_up'
    | 'whole_package_up'
    | 'length_practical'
    | 'area_practical'
    | 'volume_practical'
    | 'currency_minor_unit'
    | 'spacing_layout'
    | 'ratio_practical'
    | 'percent_practical';

export type UnitCategory =
    'length' | 'area' | 'volume' | 'mass' | 'density' | 'ratio' | 'count' | 'package' | 'currency';

export type LengthUnit = 'mm' | 'cm' | 'm' | 'in' | 'ft';
export type AreaUnit = 'mm2' | 'cm2' | 'm2' | 'in2' | 'ft2' | 'yd2';
export type VolumeUnit = 'l' | 'm3' | 'ft3' | 'yd3';
export type MassUnit = 'kg' | 'lb' | 'us_ton';
export type DensityUnit = 'kg_m3' | 'lb_ft3';
export type RatioUnit = 'ratio';
export type CountUnit = 'each';
export type PackageUnit = 'package';
export type CurrencyUnit = 'currency_minor';
export type UnitCode =
    LengthUnit | AreaUnit | VolumeUnit | MassUnit | DensityUnit | RatioUnit | CountUnit | PackageUnit | CurrencyUnit;

export type UnitForCategory<C extends UnitCategory> = C extends 'length'
    ? LengthUnit
    : C extends 'area'
      ? AreaUnit
      : C extends 'volume'
        ? VolumeUnit
        : C extends 'mass'
          ? MassUnit
          : C extends 'density'
            ? DensityUnit
            : C extends 'ratio'
              ? RatioUnit
              : C extends 'count'
                ? CountUnit
                : C extends 'package'
                  ? PackageUnit
                  : CurrencyUnit;

export type FieldError = Readonly<{
    field: string;
    code: string;
    message: string;
}>;

export type CalculationWarning = Readonly<{
    code: string;
    severity: 'info' | 'caution' | 'critical';
    message: string;
    field?: string;
}>;

export type ResultMetric = Readonly<{
    key: string;
    label: string;
    value: number;
    unit: UnitCode;
    displayUnits?: Partial<Record<UnitSystem, UnitCode>>;
    precision: PrecisionPolicyKey;
    currency?: string;
}>;

export type MaterialRef = VersionRef &
    Readonly<{
        label: string;
        unit: UnitCode;
    }>;

export type MaterialPackage = Readonly<{
    key: string;
    label: string;
    material: VersionRef;
    quantity: number;
    unit: UnitCode;
}>;

export type MaterialDefinition = VersionRef &
    Readonly<{
        label: string;
        category: UnitCategory;
        baseUnit: UnitCode;
        packages: readonly MaterialPackage[];
    }>;

export type Money = Readonly<{
    currency: string;
    minorUnits: number;
}>;

export type CostLine = Readonly<{
    key: string;
    label: string;
    quantity: number;
    unitPrice: Money;
    total: Money;
}>;

export type ShoppingListItem = Readonly<{
    key: string;
    label: string;
    requiredQuantity: number;
    purchaseQuantity: number;
    unit: UnitCode;
    packageCount?: number;
    packageRef?: VersionRef;
    estimatedCost?: Money;
}>;

export type ResultProvenance = Readonly<{
    formula: FormulaRef;
    rules: readonly RuleProvenance[];
    materials: readonly VersionRef[];
}>;

export type RuleProvenance = VersionRef &
    Readonly<{
        publisher: string;
        sourceType: string;
        jurisdiction: string;
        citation: string;
        sourceUrl?: string;
        retrievedDate?: string;
        effectiveDate?: string;
        limitations: readonly string[];
    }>;

export type CalculationResult = Readonly<{
    ok: boolean;
    calculatorKey: string;
    formula: FormulaRef;
    unitSystem: UnitSystem;
    metrics: readonly ResultMetric[];
    shoppingList: readonly ShoppingListItem[];
    steps: readonly string[];
    assumptions: readonly string[];
    warnings: readonly CalculationWarning[];
    errors: readonly FieldError[];
    provenance: ResultProvenance;
    visualization?: Readonly<{
        rendererKey: string;
        data: VisualizationObject;
    }>;
}>;

export type VisualizationValue = number | string | boolean | readonly VisualizationValue[] | VisualizationObject;
export interface VisualizationObject {
    readonly [key: string]: VisualizationValue;
}

export type NormalizedValue = number | string | boolean | readonly NormalizedValue[] | NormalizedObject;
export interface NormalizedObject {
    readonly [key: string]: NormalizedValue;
}
export type NormalizedInput = Readonly<Record<string, NormalizedValue>>;
