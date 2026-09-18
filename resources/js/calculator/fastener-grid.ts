export type FastenerGridInput = Readonly<{
    sheetLengthMetres: number;
    sheetWidthMetres: number;
    framingSpacingMetres: number;
    fieldSpacingMetres: number;
    edgeSpacingMetres: number;
    sheetCount: number;
    layoutColumns?: number;
}>;

export type FastenerGridBreakdown = Readonly<{
    sheetCount: number;
    framingLinesPerSheet: number;
    fieldLinesPerSheet: number;
    rawEdgePathFasteners: number;
    intraSheetDuplicateAdjustment: number;
    edgeFasteners: number;
    fieldFasteners: number;
    sharedLongEdges: number;
    sharedShortEdges: number;
    sharedEdgeAdjustment: number;
    fastenersBeforeLayers: number;
}>;

function positiveFinite(value: number): boolean {
    return Number.isFinite(value) && value > 0;
}

function ceilingRatio(numerator: number, denominator: number): number {
    const ratio = numerator / denominator;
    const nearest = Math.round(ratio);
    return Math.abs(ratio - nearest) <= 1e-12 * Math.max(1, Math.abs(ratio)) ? nearest : Math.ceil(ratio);
}

export function spacedPointCount(span: number, maximumSpacing: number): number {
    if (!positiveFinite(span) || !positiveFinite(maximumSpacing)) {
        throw new RangeError('Grid spans and spacing must be positive finite values.');
    }
    return ceilingRatio(span, maximumSpacing) + 1;
}

export function estimateFastenerGrid(input: FastenerGridInput): FastenerGridBreakdown {
    for (const value of [
        input.sheetLengthMetres,
        input.sheetWidthMetres,
        input.framingSpacingMetres,
        input.fieldSpacingMetres,
        input.edgeSpacingMetres,
    ]) {
        if (!positiveFinite(value)) throw new RangeError('Grid dimensions and spacing must be positive finite values.');
    }
    if (!Number.isSafeInteger(input.sheetCount) || input.sheetCount < 1) {
        throw new RangeError('Sheet count must be a positive safe integer.');
    }
    if (input.sheetWidthMetres < input.framingSpacingMetres) {
        throw new RangeError('Sheet width cannot form a supported framing interval at the selected spacing.');
    }

    const framingLinesPerSheet = ceilingRatio(input.sheetWidthMetres, input.framingSpacingMetres) + 1;
    const fieldLinesPerSheet = Math.max(framingLinesPerSheet - 2, 0);
    const edgePointsOnLongSide = spacedPointCount(input.sheetLengthMetres, input.edgeSpacingMetres);
    const fieldPointsOnLine = Math.max(spacedPointCount(input.sheetLengthMetres, input.fieldSpacingMetres) - 2, 0);
    const rawEdgePathFastenersPerSheet = 2 * edgePointsOnLongSide + 2 * framingLinesPerSheet;
    const intraSheetDuplicateAdjustmentPerSheet = 4;
    const edgeFastenersPerSheet = rawEdgePathFastenersPerSheet - intraSheetDuplicateAdjustmentPerSheet;
    const fieldFastenersPerSheet = fieldLinesPerSheet * fieldPointsOnLine;

    let sharedLongEdges = 0;
    let sharedShortEdges = 0;
    if (input.layoutColumns !== undefined) {
        if (!Number.isSafeInteger(input.layoutColumns) || input.layoutColumns < 1) {
            throw new RangeError('Layout columns must be a positive safe integer.');
        }
        const columns = Math.min(input.layoutColumns, input.sheetCount);
        const rows = Math.ceil(input.sheetCount / columns);
        sharedLongEdges = input.sheetCount - rows;
        sharedShortEdges = Math.max(0, input.sheetCount - columns);
    }

    const edgeFasteners = edgeFastenersPerSheet * input.sheetCount;
    const fieldFasteners = fieldFastenersPerSheet * input.sheetCount;
    const rawEdgePathFasteners = rawEdgePathFastenersPerSheet * input.sheetCount;
    const intraSheetDuplicateAdjustment = intraSheetDuplicateAdjustmentPerSheet * input.sheetCount;

    // A shared framing member does not mean adjacent panel edges share fasteners.
    // Each panel edge has its own offset fastener row, so ordinary sheet joints
    // have no same-coordinate fasteners to deduct. The only duplicate coordinates
    // in this model are each sheet's four corners, removed above before reporting
    // the unique edge-fastener total.
    const sharedEdgeAdjustment = 0;
    const fastenersBeforeLayers = edgeFasteners + fieldFasteners;
    if (!Number.isSafeInteger(fastenersBeforeLayers) || fastenersBeforeLayers < 1) {
        throw new RangeError('Grid result is outside the supported integer range.');
    }

    return {
        sheetCount: input.sheetCount,
        framingLinesPerSheet,
        fieldLinesPerSheet,
        rawEdgePathFasteners,
        intraSheetDuplicateAdjustment,
        edgeFasteners,
        fieldFasteners,
        sharedLongEdges,
        sharedShortEdges,
        sharedEdgeAdjustment,
        fastenersBeforeLayers,
    };
}
