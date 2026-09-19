import type { UnitCategory, UnitCode, UnitForCategory } from './contracts.ts';

export type UnitDefinition<C extends UnitCategory = UnitCategory> = Readonly<{
    code: UnitForCategory<C>;
    category: C;
    symbol: string;
    siFactor: number;
}>;

export class UnitConversionError extends Error {}

export const UNIT_DEFINITIONS: Readonly<Record<UnitCode, UnitDefinition>> = {
    mm: { code: 'mm', category: 'length', symbol: 'mm', siFactor: 0.001 },
    cm: { code: 'cm', category: 'length', symbol: 'cm', siFactor: 0.01 },
    m: { code: 'm', category: 'length', symbol: 'm', siFactor: 1 },
    in: { code: 'in', category: 'length', symbol: 'in', siFactor: 0.0254 },
    ft: { code: 'ft', category: 'length', symbol: 'ft', siFactor: 0.3048 },
    mm2: { code: 'mm2', category: 'area', symbol: 'mm²', siFactor: 0.000001 },
    cm2: { code: 'cm2', category: 'area', symbol: 'cm²', siFactor: 0.0001 },
    m2: { code: 'm2', category: 'area', symbol: 'm²', siFactor: 1 },
    in2: { code: 'in2', category: 'area', symbol: 'in²', siFactor: 0.00064516 },
    ft2: { code: 'ft2', category: 'area', symbol: 'ft²', siFactor: 0.09290304 },
    yd2: { code: 'yd2', category: 'area', symbol: 'yd²', siFactor: 0.83612736 },
    l: { code: 'l', category: 'volume', symbol: 'L', siFactor: 0.001 },
    m3: { code: 'm3', category: 'volume', symbol: 'm³', siFactor: 1 },
    ft3: { code: 'ft3', category: 'volume', symbol: 'ft³', siFactor: 0.028316846592 },
    yd3: { code: 'yd3', category: 'volume', symbol: 'yd³', siFactor: 0.764554857984 },
    kg: { code: 'kg', category: 'mass', symbol: 'kg', siFactor: 1 },
    lb: { code: 'lb', category: 'mass', symbol: 'lb', siFactor: 0.45359237 },
    us_ton: { code: 'us_ton', category: 'mass', symbol: 'US ton', siFactor: 907.18474 },
    kg_m3: { code: 'kg_m3', category: 'density', symbol: 'kg/m³', siFactor: 1 },
    lb_ft3: {
        code: 'lb_ft3',
        category: 'density',
        symbol: 'lb/ft³',
        siFactor: 0.45359237 / 0.028316846592,
    },
    ratio: { code: 'ratio', category: 'ratio', symbol: '×', siFactor: 1 },
    each: { code: 'each', category: 'count', symbol: 'each', siFactor: 1 },
    package: { code: 'package', category: 'package', symbol: 'package', siFactor: 1 },
    currency_minor: {
        code: 'currency_minor',
        category: 'currency',
        symbol: 'minor unit',
        siFactor: 1,
    },
};

function assertFinite(value: number): void {
    if (!Number.isFinite(value)) {
        throw new UnitConversionError('Unit conversion requires a finite numeric value.');
    }
}

export function getUnitDefinition(unit: UnitCode): UnitDefinition {
    return UNIT_DEFINITIONS[unit];
}

export function toSi<C extends UnitCategory>(value: number, unit: UnitForCategory<C>): number {
    assertFinite(value);
    const converted = value * UNIT_DEFINITIONS[unit].siFactor;
    assertFinite(converted);

    return converted;
}

export function fromSi<C extends UnitCategory>(value: number, unit: UnitForCategory<C>): number {
    assertFinite(value);
    const converted = value / UNIT_DEFINITIONS[unit].siFactor;
    assertFinite(converted);

    return converted;
}

export function convertUnit(value: number, from: UnitCode, to: UnitCode): number {
    assertFinite(value);
    const fromDefinition = UNIT_DEFINITIONS[from];
    const toDefinition = UNIT_DEFINITIONS[to];

    if (fromDefinition.category !== toDefinition.category) {
        throw new UnitConversionError(
            `Cannot convert ${fromDefinition.category} unit ${from} to ${toDefinition.category} unit ${to}.`,
        );
    }

    const converted = (value * fromDefinition.siFactor) / toDefinition.siFactor;
    assertFinite(converted);

    return converted;
}
