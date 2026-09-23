import type {
    CalculationResult,
    CalculationWarning,
    FieldError,
    NormalizedInput,
    NormalizedObject,
    NormalizedValue,
} from '../contracts.ts';
import {
    FENCE_POST_SPACING_METRICS,
    FENCE_POST_SPACING_VISUALIZATION_ID,
    LINEAR_EQUAL_SPACING_FORMULA_ID,
} from '../fence-post-spacing-identifiers.ts';
import type { FormulaExecutionContext, FormulaPlugin } from '../plugin.ts';
import { calculateStage8Binding, STAGE8_BINDINGS_BY_FAMILY } from './stage-8-bindings.ts';

type ReservedSpan = Readonly<{ start: number; width: number }>;
type SegmentInput = Readonly<{
    length: number;
    sharedStart: boolean;
    reservedSpans: readonly ReservedSpan[];
    fixedPositions: readonly number[];
}>;
type Interval = Readonly<{ start: number; end: number }>;

const FORMULA_VERSION = '1.0.0';
const POSITION_TOLERANCE = 1e-9;

function isObject(value: NormalizedValue | undefined): value is NormalizedObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isArray(value: NormalizedValue | undefined): value is readonly NormalizedValue[] {
    return Array.isArray(value);
}

function finiteNumber(value: NormalizedValue | undefined): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parseSegments(value: NormalizedValue | undefined): readonly SegmentInput[] | null {
    if (!isArray(value)) {
        return null;
    }

    const segments: SegmentInput[] = [];
    for (const candidate of value) {
        if (!isObject(candidate)) {
            return null;
        }
        const length = finiteNumber(candidate.length);
        const sharedStart = candidate.shared_start;
        const rawReserved = candidate.reserved_spans;
        const rawFixed = candidate.fixed_positions;
        if (length === null || typeof sharedStart !== 'boolean' || !isArray(rawReserved) || !isArray(rawFixed)) {
            return null;
        }

        const reservedSpans: ReservedSpan[] = [];
        for (const span of rawReserved) {
            if (!isObject(span)) {
                return null;
            }
            const start = finiteNumber(span.start);
            const width = finiteNumber(span.width);
            if (start === null || width === null) {
                return null;
            }
            reservedSpans.push({ start, width });
        }

        const fixedPositions: number[] = [];
        for (const position of rawFixed) {
            const parsed = finiteNumber(position);
            if (parsed === null) {
                return null;
            }
            fixedPositions.push(parsed);
        }

        segments.push({ length, sharedStart, reservedSpans, fixedPositions });
    }

    return segments;
}

function nearlyEqual(left: number, right: number): boolean {
    return Math.abs(left - right) <= POSITION_TOLERANCE * Math.max(1, Math.abs(left), Math.abs(right));
}

function intervalCountFor(length: number, maximumSpacing: number): number {
    const ratio = length / maximumSpacing;
    const nearestInteger = Math.round(ratio);
    if (nearlyEqual(ratio, nearestInteger)) {
        return Math.max(1, nearestInteger);
    }
    return Math.max(1, Math.ceil(ratio));
}

function addUniquePosition(positions: number[], position: number): void {
    if (!positions.some((existing) => nearlyEqual(existing, position))) {
        positions.push(position);
    }
}

function mergeReservedSpans(
    spans: readonly ReservedSpan[],
    segmentLength: number,
    segmentIndex: number,
    warnings: CalculationWarning[],
): readonly Interval[] {
    const clipped: Interval[] = [];
    for (const [spanIndex, span] of spans.entries()) {
        const rawEnd = span.start + span.width;
        if (span.start >= segmentLength || rawEnd > segmentLength + POSITION_TOLERANCE) {
            warnings.push({
                code: 'reserved_span_exceeds_segment',
                severity: 'caution',
                field: `segments.${segmentIndex}.reserved_spans.${spanIndex}`,
                message: `Reserved span ${spanIndex + 1} on segment ${segmentIndex + 1} extends beyond the run and was limited to the run boundary.`,
            });
        }
        const start = Math.min(segmentLength, Math.max(0, span.start));
        const end = Math.min(segmentLength, Math.max(0, rawEnd));
        if (end > start + POSITION_TOLERANCE) {
            clipped.push({ start, end });
        }
    }

    clipped.sort((left, right) => left.start - right.start || left.end - right.end);
    const merged: Interval[] = [];
    for (const span of clipped) {
        const previous = merged.at(-1);
        if (!previous || span.start > previous.end + POSITION_TOLERANCE) {
            merged.push(span);
            continue;
        }
        warnings.push({
            code: 'reserved_spans_overlap',
            severity: 'caution',
            field: `segments.${segmentIndex}.reserved_spans`,
            message: `Overlapping reserved spans on segment ${segmentIndex + 1} were treated as one reserved span.`,
        });
        merged[merged.length - 1] = { start: previous.start, end: Math.max(previous.end, span.end) };
    }
    return merged;
}

function freeSpans(segmentLength: number, reserved: readonly Interval[]): readonly Interval[] {
    const free: Interval[] = [];
    let cursor = 0;
    for (const span of reserved) {
        if (span.start > cursor + POSITION_TOLERANCE) {
            free.push({ start: cursor, end: span.start });
        }
        cursor = Math.max(cursor, span.end);
    }
    if (cursor < segmentLength - POSITION_TOLERANCE) {
        free.push({ start: cursor, end: segmentLength });
    }
    return free;
}

function failure(
    context: FormulaExecutionContext,
    errors: readonly FieldError[],
    warnings: readonly CalculationWarning[] = [],
): CalculationResult {
    return {
        ok: false,
        calculatorKey: context.calculatorKey,
        formula: { key: LINEAR_EQUAL_SPACING_FORMULA_ID, version: FORMULA_VERSION },
        unitSystem: context.unitSystem,
        metrics: [],
        shoppingList: [],
        steps: [],
        assumptions: [],
        warnings,
        errors,
        provenance: {
            formula: { key: LINEAR_EQUAL_SPACING_FORMULA_ID, version: FORMULA_VERSION },
            rules: [],
            materials: [],
        },
    };
}

function calculate(input: NormalizedInput, context: FormulaExecutionContext): CalculationResult {
    if (context.calculatorKey !== 'fence_post_spacing')
        return calculateStage8Binding(input, context, LINEAR_EQUAL_SPACING_FORMULA_ID);
    const segments = parseSegments(input.segments);
    const maximumSpacing = finiteNumber(input.maximum_spacing);
    const includeEndPosts = input.include_end_posts;
    if (!segments || segments.length === 0 || maximumSpacing === null || typeof includeEndPosts !== 'boolean') {
        throw new TypeError('Linear equal spacing requires normalized segments, spacing, and layout mode.');
    }

    const warnings: CalculationWarning[] = [];
    const errors: FieldError[] = [];
    segments.forEach((segment, segmentIndex) => {
        segment.fixedPositions.forEach((position, positionIndex) => {
            if (position <= 0 || position >= segment.length) {
                errors.push({
                    field: `segments.${segmentIndex}.fixed_positions.${positionIndex}`,
                    code: 'fixed_position_outside_segment',
                    message: `Fixed post ${positionIndex + 1} on segment ${segmentIndex + 1} must be inside the run.`,
                });
            }
        });
    });
    if (errors.length > 0) {
        return failure(context, errors);
    }

    let largestActualSpacing = 0;
    let totalIntervals = 0;
    const segmentLayouts = segments.map((segment, segmentIndex) => {
        const reserved = mergeReservedSpans(segment.reservedSpans, segment.length, segmentIndex, warnings);
        const free = freeSpans(segment.length, reserved);
        const positions: number[] = [0, segment.length];
        reserved.forEach((span) => {
            addUniquePosition(positions, span.start);
            addUniquePosition(positions, span.end);
        });

        const spanLayouts: Array<{
            start_m: number;
            end_m: number;
            interval_count: number;
            actual_spacing_m: number;
        }> = [];
        for (const freeSpan of free) {
            const anchors = [
                freeSpan.start,
                ...segment.fixedPositions.filter(
                    (position) =>
                        position > freeSpan.start + POSITION_TOLERANCE && position < freeSpan.end - POSITION_TOLERANCE,
                ),
                freeSpan.end,
            ].sort((left, right) => left - right);

            for (let anchorIndex = 0; anchorIndex < anchors.length - 1; anchorIndex += 1) {
                const start = anchors[anchorIndex];
                const end = anchors[anchorIndex + 1];
                if (start === undefined || end === undefined || end <= start + POSITION_TOLERANCE) {
                    continue;
                }
                const length = end - start;
                const intervals = intervalCountFor(length, maximumSpacing);
                const actualSpacing = length / intervals;
                totalIntervals += intervals;
                largestActualSpacing = Math.max(largestActualSpacing, actualSpacing);
                spanLayouts.push({
                    start_m: start,
                    end_m: end,
                    interval_count: intervals,
                    actual_spacing_m: actualSpacing,
                });
                for (let intervalIndex = 0; intervalIndex <= intervals; intervalIndex += 1) {
                    addUniquePosition(positions, start + (length * intervalIndex) / intervals);
                }
            }
        }

        for (const position of segment.fixedPositions) {
            if (reserved.some((span) => position > span.start && position < span.end)) {
                warnings.push({
                    code: 'fixed_post_inside_reserved_span',
                    severity: 'caution',
                    field: `segments.${segmentIndex}.fixed_positions`,
                    message: `A fixed post on segment ${segmentIndex + 1} lies inside a reserved span; verify the site layout.`,
                });
            }
            addUniquePosition(positions, position);
        }
        positions.sort((left, right) => left - right);

        return {
            segment_number: segmentIndex + 1,
            length_m: segment.length,
            shared_start: segment.sharedStart,
            post_positions_m: positions,
            reserved_spans: reserved.map((span) => ({ start_m: span.start, end_m: span.end })),
            spacing_spans: spanLayouts,
        };
    });

    const sharedCorners = segments.slice(1).filter((segment) => segment.sharedStart).length;
    const terminalEnds = segments.length * 2 - sharedCorners * 2;
    const physicalPosts =
        segmentLayouts.reduce((total, segment) => total + segment.post_positions_m.length, 0) - sharedCorners;
    const totalPosts = includeEndPosts ? physicalPosts : physicalPosts - terminalEnds;
    const endPosts = includeEndPosts ? terminalEnds : 0;
    const cornerPosts = sharedCorners;
    const intermediatePosts = totalPosts - endPosts - cornerPosts;

    return {
        ok: true,
        calculatorKey: context.calculatorKey,
        formula: { key: LINEAR_EQUAL_SPACING_FORMULA_ID, version: FORMULA_VERSION },
        unitSystem: context.unitSystem,
        metrics: [
            {
                key: FENCE_POST_SPACING_METRICS.totalPosts,
                label: 'Total posts',
                value: totalPosts,
                unit: 'each',
                precision: 'whole_item_up',
            },
            {
                key: FENCE_POST_SPACING_METRICS.endPosts,
                label: 'Terminal end posts',
                value: endPosts,
                unit: 'each',
                precision: 'whole_item_up',
            },
            {
                key: FENCE_POST_SPACING_METRICS.cornerPosts,
                label: 'Shared corner posts',
                value: cornerPosts,
                unit: 'each',
                precision: 'whole_item_up',
            },
            {
                key: FENCE_POST_SPACING_METRICS.intermediatePosts,
                label: 'Intermediate or fixed posts',
                value: intermediatePosts,
                unit: 'each',
                precision: 'whole_item_up',
            },
            {
                key: FENCE_POST_SPACING_METRICS.intervals,
                label: 'Total free-span intervals',
                value: totalIntervals,
                unit: 'each',
                precision: 'whole_item_up',
            },
            {
                key: FENCE_POST_SPACING_METRICS.largestSpacing,
                label: 'Largest actual spacing',
                value: largestActualSpacing,
                unit: 'm',
                displayUnits: { imperial: 'ft', metric: 'm' },
                precision: 'spacing_layout',
            },
        ],
        shoppingList: [],
        steps: [
            'Split each run around reserved spans and user-supplied fixed posts.',
            'Use the minimum whole number of equal intervals needed to stay at or below the selected maximum.',
            'Merge shared segment endpoints into one physical corner post when requested.',
        ],
        assumptions: [
            'Fence runs are measured along their centerline and each listed run is straight.',
            'Reserved-span boundaries are treated as fixed post locations.',
            'The selected maximum spacing is a project input, not a code or manufacturer recommendation.',
        ],
        warnings,
        errors: [],
        provenance: {
            formula: { key: LINEAR_EQUAL_SPACING_FORMULA_ID, version: FORMULA_VERSION },
            rules: [],
            materials: [],
        },
        visualization: {
            rendererKey: FENCE_POST_SPACING_VISUALIZATION_ID,
            data: {
                maximum_spacing_m: maximumSpacing,
                include_end_posts: includeEndPosts,
                segments: segmentLayouts,
            },
        },
    };
}

export const LINEAR_EQUAL_SPACING_FORMULA: FormulaPlugin = {
    key: LINEAR_EQUAL_SPACING_FORMULA_ID,
    version: FORMULA_VERSION,
    sourceFile: 'resources/js/calculator/formulas/linear-equal-spacing-v1.ts',
    inputKeys: ['segments', 'maximum_spacing', 'include_end_posts'],
    outputMetricKeys: Object.values(FENCE_POST_SPACING_METRICS),
    bindings: STAGE8_BINDINGS_BY_FAMILY.linear_equal_spacing_v1,
    calculate,
};
