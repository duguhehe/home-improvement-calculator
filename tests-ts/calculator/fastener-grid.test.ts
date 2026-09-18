import { describe, expect, it } from 'vitest';

import { estimateFastenerGrid, spacedPointCount } from '../../resources/js/calculator/fastener-grid.ts';

const sheet = {
    sheetLengthMetres: 2.4384,
    sheetWidthMetres: 1.2192,
    framingSpacingMetres: 0.4064,
    fieldSpacingMetres: 0.4064,
    edgeSpacingMetres: 0.4064,
} as const;

describe('fastener grid primitives', () => {
    it('counts interval endpoints with exact-boundary tolerance', () => {
        expect(spacedPointCount(2.4384, 0.4064)).toBe(7);
        expect(spacedPointCount(96 * 0.0254, 16 * 0.0254)).toBe(7);
    });

    it('counts a single sheet once at true same-coordinate edge-path intersections', () => {
        const grid = estimateFastenerGrid({ ...sheet, sheetCount: 1, layoutColumns: 1 });
        expect(grid.framingLinesPerSheet).toBe(4);
        expect(grid.rawEdgePathFasteners).toBe(22);
        expect(grid.intraSheetDuplicateAdjustment).toBe(4);
        expect(grid.edgeFasteners).toBe(18);
        expect(grid.fieldFasteners).toBe(10);
        expect(grid.sharedEdgeAdjustment).toBe(0);
        expect(grid.fastenersBeforeLayers).toBe(28);
    });

    it.each([
        {
            layout: '1 x 1',
            sheetCount: 1,
            layoutColumns: 1,
            sharedLongEdges: 0,
            sharedShortEdges: 0,
            edgeFasteners: 18,
            fieldFasteners: 10,
            total: 28,
        },
        {
            layout: '1 x 2',
            sheetCount: 2,
            layoutColumns: 2,
            sharedLongEdges: 1,
            sharedShortEdges: 0,
            edgeFasteners: 36,
            fieldFasteners: 20,
            total: 56,
        },
        {
            layout: '2 x 1',
            sheetCount: 2,
            layoutColumns: 1,
            sharedLongEdges: 0,
            sharedShortEdges: 1,
            edgeFasteners: 36,
            fieldFasteners: 20,
            total: 56,
        },
        {
            layout: '2 x 2',
            sheetCount: 4,
            layoutColumns: 2,
            sharedLongEdges: 2,
            sharedShortEdges: 2,
            edgeFasteners: 72,
            fieldFasteners: 40,
            total: 112,
        },
    ])(
        'retains both panel-edge rows for the $layout layout',
        ({ sheetCount, layoutColumns, sharedLongEdges, sharedShortEdges, edgeFasteners, fieldFasteners, total }) => {
            const grid = estimateFastenerGrid({ ...sheet, sheetCount, layoutColumns });
            expect(grid.sharedLongEdges).toBe(sharedLongEdges);
            expect(grid.sharedShortEdges).toBe(sharedShortEdges);
            expect(grid.edgeFasteners).toBe(edgeFasteners);
            expect(grid.fieldFasteners).toBe(fieldFasteners);
            expect(grid.sharedEdgeAdjustment).toBe(0);
            expect(grid.fastenersBeforeLayers).toBe(total);
        },
    );

    it('does not merge two panel-edge rows merely because they share framing', () => {
        const isolated = estimateFastenerGrid({ ...sheet, sheetCount: 2 });
        const adjacentLong = estimateFastenerGrid({ ...sheet, sheetCount: 2, layoutColumns: 2 });
        const adjacentShort = estimateFastenerGrid({ ...sheet, sheetCount: 2, layoutColumns: 1 });
        expect(adjacentLong.sharedLongEdges).toBe(1);
        expect(adjacentShort.sharedShortEdges).toBe(1);
        expect(adjacentLong.fastenersBeforeLayers).toBe(isolated.fastenersBeforeLayers);
        expect(adjacentShort.fastenersBeforeLayers).toBe(isolated.fastenersBeforeLayers);
    });

    it('responds independently to framing, field, and edge spacing', () => {
        const baseline = estimateFastenerGrid({ ...sheet, sheetCount: 1, layoutColumns: 1 });
        const tighterFraming = estimateFastenerGrid({ ...sheet, framingSpacingMetres: 0.3048, sheetCount: 1 });
        const tighterField = estimateFastenerGrid({ ...sheet, fieldSpacingMetres: 0.2032, sheetCount: 1 });
        const tighterEdge = estimateFastenerGrid({ ...sheet, edgeSpacingMetres: 0.2032, sheetCount: 1 });
        expect(tighterFraming.fieldFasteners).toBeGreaterThan(baseline.fieldFasteners);
        expect(tighterField.fieldFasteners).toBeGreaterThan(baseline.fieldFasteners);
        expect(tighterEdge.edgeFasteners).toBeGreaterThan(baseline.edgeFasteners);
    });

    it('rejects invalid, non-finite, and unsupported framing geometry', () => {
        expect(() => estimateFastenerGrid({ ...sheet, sheetCount: 0 })).toThrow(RangeError);
        expect(() => estimateFastenerGrid({ ...sheet, fieldSpacingMetres: Number.NaN, sheetCount: 1 })).toThrow(
            RangeError,
        );
        expect(() =>
            estimateFastenerGrid({ ...sheet, sheetWidthMetres: 0.2, framingSpacingMetres: 0.4, sheetCount: 1 }),
        ).toThrow(/supported framing interval/);
    });
});
