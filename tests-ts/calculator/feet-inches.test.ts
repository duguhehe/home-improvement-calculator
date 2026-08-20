import { describe, expect, it } from 'vitest';

import { parseFeetInches } from '../../resources/js/calculator/feet-inches.ts';

describe('feet and inches parser', () => {
    it.each([
        ['12 ft 6 in', 3.81],
        ['12\' 6"', 3.81],
        ['12′ 6″', 3.81],
        ['12 ft 6 1/2 in', 3.8227],
        ['150 in', 3.81],
        ['12.5 ft', 3.81],
    ])('parses %s explicitly', (input, expectedMetres) => {
        const result = parseFeetInches(input);
        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(result.metres).toBeCloseTo(expectedMetres, 10);
        }
    });

    it.each([
        ['', 'empty'],
        ['12 6', 'malformed'],
        ['12 ft 13 in', 'inch_range'],
        ['-2 ft', 'negative'],
        ['six feet', 'malformed'],
        ['1 ft 1/0 in', 'malformed'],
        [Number.NaN, 'malformed'],
        [Number.POSITIVE_INFINITY, 'malformed'],
    ])('rejects %p with a defined error', (input, code) => {
        const result = parseFeetInches(input);
        expect(result).toMatchObject({ ok: false, code });
    });
});
