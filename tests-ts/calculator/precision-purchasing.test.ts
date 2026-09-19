import { describe, expect, it } from 'vitest';

import { formatWithPolicy, roundWithPolicy } from '../../resources/js/calculator/precision.ts';
import {
    calculateCostLine,
    formatMoney,
    optimizePackages,
    parseMoneyToMinorUnits,
} from '../../resources/js/calculator/purchasing.ts';

describe('precision and purchasing policies', () => {
    it('applies named practical precision policies', () => {
        expect(roundWithPolicy(2.0001, 'whole_item_up')).toBe(3);
        expect(roundWithPolicy(2, 'whole_package_up')).toBe(2);
        expect(roundWithPolicy(1.23456, 'length_practical')).toBe(1.235);
        expect(roundWithPolicy(1.235, 'area_practical')).toBe(1.24);
        expect(roundWithPolicy(1.005, 'area_practical')).toBe(1.01);
        expect(roundWithPolicy(-1.005, 'area_practical')).toBe(-1.01);
        expect(roundWithPolicy(12.34, 'percent_practical')).toBe(12.3);
        expect(roundWithPolicy(1.155, 'ratio_practical')).toBe(1.155);
        expect(formatWithPolicy(12.5, 'length_practical')).toBe('12.5');
    });

    it('rejects NaN and infinite rounding inputs', () => {
        expect(() => roundWithPolicy(Number.NaN, 'area_practical')).toThrow(RangeError);
        expect(() => roundWithPolicy(Number.POSITIVE_INFINITY, 'volume_practical')).toThrow(RangeError);
    });

    it('never purchases less than the required quantity', () => {
        const optimized = optimizePackages(10.01, 3);
        expect(optimized).toMatchObject({
            requiredQuantity: 10.01,
            packageQuantity: 3,
            packageCount: 4,
            purchaseQuantity: 12,
        });
        expect(optimized.surplusQuantity).toBeCloseTo(1.99, 12);
        expect(optimized.purchaseQuantity).toBeGreaterThanOrEqual(optimized.requiredQuantity);
        expect(optimizePackages(0, 3).packageCount).toBe(0);
    });

    it('uses integer currency minor units and rejects unsafe costs', () => {
        expect(calculateCostLine('package', 'Package', 3, { currency: 'USD', minorUnits: 1299 }).total).toEqual({
            currency: 'USD',
            minorUnits: 3897,
        });
        expect(() => calculateCostLine('bad', 'Bad', 1, { currency: 'usd', minorUnits: 100 })).toThrow(RangeError);
        expect(() => calculateCostLine('bad', 'Bad', -1, { currency: 'USD', minorUnits: 100 })).toThrow(RangeError);
        expect(() => optimizePackages(1, 0)).toThrow(RangeError);
        expect(() => optimizePackages(Number.NaN, 2)).toThrow(RangeError);
    });

    it('handles exact package tolerance without underbuying deliberate overages', () => {
        expect(optimizePackages(20 * (1 + 2e-13), 10)).toMatchObject({
            requiredQuantity: 20,
            packageCount: 2,
            purchaseQuantity: 20,
        });
        expect(optimizePackages(20.000001, 10).packageCount).toBe(3);
    });

    it('parses and formats currency through integer minor units', () => {
        expect(parseMoneyToMinorUnits('19.99', 'USD')).toEqual({ currency: 'USD', minorUnits: 1999 });
        expect(parseMoneyToMinorUnits('100', 'JPY')).toEqual({ currency: 'JPY', minorUnits: 100 });
        expect(formatMoney({ currency: 'USD', minorUnits: 7996 })).toContain('79.96');
        expect(() => parseMoneyToMinorUnits('19.999', 'USD')).toThrow(RangeError);
        expect(() => parseMoneyToMinorUnits('-1', 'USD')).toThrow(RangeError);
        expect(() => parseMoneyToMinorUnits('1,000', 'USD')).toThrow(RangeError);
    });
});
