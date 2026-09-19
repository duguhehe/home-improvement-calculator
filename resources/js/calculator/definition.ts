import type { FormulaRef, PrecisionPolicyKey, UnitCategory, UnitCode, UnitSystem, VersionRef } from './contracts.ts';

export type SafeRange = Readonly<{
    min: number;
    max: number;
}>;

type BaseField = Readonly<{
    key: string;
    label: string;
    description: string;
    required: boolean;
}>;

export type NumericFieldDefinition = BaseField &
    Readonly<{
        kind: 'number' | 'percentage' | 'money';
        safeRange: SafeRange;
        precision: PrecisionPolicyKey;
        inputMode: 'decimal' | 'numeric';
        suffix?: string;
    }>;

export type MeasurementFieldDefinition = BaseField &
    Readonly<{
        kind: 'measurement';
        quantity: Extract<UnitCategory, 'length' | 'area' | 'volume' | 'mass' | 'density'>;
        safeRangeSi: SafeRange;
        units: Readonly<Record<UnitSystem, readonly UnitCode[]>>;
        defaultUnit: Readonly<Record<UnitSystem, UnitCode>>;
        imperialFormat?: 'decimal' | 'feet_inches';
        precision: PrecisionPolicyKey;
        inputMode: 'decimal' | 'text';
    }>;

export type SelectFieldDefinition = BaseField &
    Readonly<{
        kind: 'select';
        options: readonly Readonly<{ value: string; label: string }>[];
    }>;

export type BooleanFieldDefinition = BaseField &
    Readonly<{
        kind: 'boolean';
        defaultValue: boolean;
    }>;

export type CurrencyFieldDefinition = BaseField &
    Readonly<{
        kind: 'currency';
    }>;

export type AreaCollectionFieldDefinition = BaseField &
    Readonly<{
        kind: 'area_collection';
        minItems: number;
        maxItems: number;
        safeLengthRangeSi: SafeRange;
        units: Readonly<Record<UnitSystem, readonly UnitCode[]>>;
        defaultUnit: Readonly<Record<UnitSystem, UnitCode>>;
        imperialFormat?: 'decimal' | 'feet_inches';
    }>;

export type SegmentCollectionFieldDefinition = BaseField &
    Readonly<{
        kind: 'segment_collection';
        minItems: number;
        maxItems: number;
        safeLengthRangeSi: SafeRange;
        units: Readonly<Record<UnitSystem, readonly UnitCode[]>>;
        defaultUnit: Readonly<Record<UnitSystem, UnitCode>>;
        imperialFormat?: 'decimal' | 'feet_inches';
        maxReservedSpans: number;
        maxFixedPositions: number;
    }>;

export type MaterialLayerCollectionFieldDefinition = BaseField &
    Readonly<{
        kind: 'material_layer_collection';
        minItems: number;
        maxItems: number;
        layerKeys: readonly string[];
        safeDepthRangeSi: SafeRange;
        safeMultiplierRange: SafeRange;
        safeWasteRange: SafeRange;
        safeDensityRangeSi: SafeRange;
        safePackageVolumeRangeSi: SafeRange;
        safePackageMassRangeSi: SafeRange;
        depthUnits: Readonly<Record<UnitSystem, readonly UnitCode[]>>;
        defaultDepthUnit: Readonly<Record<UnitSystem, UnitCode>>;
        densityUnits: Readonly<Record<UnitSystem, readonly UnitCode[]>>;
        defaultDensityUnit: Readonly<Record<UnitSystem, UnitCode>>;
        volumeUnits: Readonly<Record<UnitSystem, readonly UnitCode[]>>;
        defaultVolumeUnit: Readonly<Record<UnitSystem, UnitCode>>;
        massUnits: Readonly<Record<UnitSystem, readonly UnitCode[]>>;
        defaultMassUnit: Readonly<Record<UnitSystem, UnitCode>>;
    }>;

export type FieldDefinition =
    | NumericFieldDefinition
    | MeasurementFieldDefinition
    | SelectFieldDefinition
    | BooleanFieldDefinition
    | SegmentCollectionFieldDefinition
    | CurrencyFieldDefinition
    | AreaCollectionFieldDefinition
    | MaterialLayerCollectionFieldDefinition;

export type ResultSectionDefinition = Readonly<{
    key: string;
    title: string;
    metricKeys: readonly string[];
}>;

export type CalculatorDefinition = Readonly<{
    key: string;
    version: string;
    title: string;
    description: string;
    route: string;
    visibility: 'development' | 'public';
    formula: FormulaRef;
    unitSystems: readonly UnitSystem[];
    defaultUnitSystem: UnitSystem;
    fields: readonly FieldDefinition[];
    rules: readonly VersionRef[];
    materials: readonly VersionRef[];
    renderer: Readonly<{
        sections: readonly ResultSectionDefinition[];
        visualizationRendererKey?: string;
    }>;
    analyticsEvents: readonly string[];
}>;
