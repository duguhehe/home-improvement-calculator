import { describe, expect, it } from 'vitest';

import {
    UNIT_DEFINITIONS,
    UnitConversionError,
    convertUnit,
    fromSi,
    toSi,
} from '../../resources/js/calculator/units.ts';

describe('unit engine', () => {
    it('uses the specified exact SI constants', () => {
        expect(toSi(1, 'in')).toBe(0.0254);
        expect(toSi(1, 'ft')).toBe(0.3048);
        expect(toSi(1, 'ft2')).toBe(0.09290304);
        expect(toSi(1, 'yd2')).toBe(0.83612736);
        expect(toSi(1, 'ft3')).toBe(0.028316846592);
        expect(toSi(1, 'yd3')).toBe(0.764554857984);
        expect(toSi(1, 'lb')).toBe(0.45359237);
        expect(toSi(1, 'us_ton')).toBe(907.18474);
    });

    it('round-trips every registered unit through its SI base', () => {
        for (const unit of Object.keys(UNIT_DEFINITIONS) as (keyof typeof UNIT_DEFINITIONS)[]) {
            expect(fromSi(toSi(42.125, unit as never), unit as never)).toBeCloseTo(42.125, 12);
        }
    });

    it('converts Imperial and Metric values equivalently', () => {
        expect(convertUnit(12.5, 'ft', 'm')).toBeCloseTo(3.81, 12);
        expect(convertUnit(100, 'ft2', 'm2')).toBeCloseTo(9.290304, 12);
        expect(convertUnit(2, 'yd3', 'l')).toBeCloseTo(1529.109715968, 9);
    });

    it('rejects incompatible categories and invalid numeric states', () => {
        expect(() => convertUnit(1, 'ft', 'm2')).toThrow(UnitConversionError);
        expect(() => convertUnit(Number.NaN, 'ft', 'm')).toThrow(UnitConversionError);
        expect(() => convertUnit(Number.POSITIVE_INFINITY, 'ft', 'm')).toThrow(UnitConversionError);
        expect(() => toSi(Number.NEGATIVE_INFINITY, 'm')).toThrow(UnitConversionError);
        expect(() => convertUnit(Number.MAX_VALUE, 'm3', 'l')).toThrow(UnitConversionError);
    });
});
