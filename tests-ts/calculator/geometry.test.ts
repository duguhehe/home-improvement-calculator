import { describe, expect, it } from 'vitest';

import {
    GeometryError,
    calculateMultiArea,
    circleArea,
    lineLength,
    rectangleArea,
} from '../../resources/js/calculator/geometry.ts';

describe('geometry primitives', () => {
    it('calculates line, rectangle, and circle primitives', () => {
        expect(lineLength({ start: { x: 0, y: 0 }, end: { x: 3, y: 4 } })).toBe(5);
        expect(rectangleArea({ kind: 'rectangle', length: 4, width: 2.5 })).toBe(10);
        expect(circleArea({ kind: 'circle', radius: 2 })).toBeCloseTo(4 * Math.PI, 12);
    });

    it('combines multiple included areas and subtracts exclusions', () => {
        expect(
            calculateMultiArea(
                [
                    { kind: 'rectangle', length: 4, width: 3 },
                    { kind: 'circle', radius: 1 },
                ],
                [{ kind: 'area', area: 2 }],
            ),
        ).toEqual({ grossArea: 12 + Math.PI, excludedArea: 2, netArea: 10 + Math.PI });
    });

    it('supports zero-area boundaries without accepting negatives or overflow', () => {
        expect(calculateMultiArea([{ kind: 'area', area: 0 }]).netArea).toBe(0);
        expect(() => rectangleArea({ kind: 'rectangle', length: -1, width: 2 })).toThrow(GeometryError);
        expect(() => circleArea({ kind: 'circle', radius: Number.NaN })).toThrow(GeometryError);
        expect(() => circleArea({ kind: 'circle', radius: Number.POSITIVE_INFINITY })).toThrow(GeometryError);
        expect(() => rectangleArea({ kind: 'rectangle', length: 1_000_001, width: 1 })).toThrow(GeometryError);
        expect(() => lineLength({ start: { x: -1_000_000, y: 0 }, end: { x: 1_000_000, y: 0 } })).toThrow(
            GeometryError,
        );
        expect(() => calculateMultiArea([{ kind: 'area', area: 1 }], [{ kind: 'area', area: 2 }])).toThrow(
            GeometryError,
        );
    });
});
