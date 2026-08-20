import type { UnitSystem, VisualizationObject, VisualizationValue } from '../contracts.ts';
import { FENCE_POST_SPACING_VISUALIZATION_ID } from '../fence-post-spacing-identifiers.ts';
import { formatWithPolicy } from '../precision.ts';
import { fromSi, getUnitDefinition } from '../units.ts';

export type FencePostMarkerViewModel = Readonly<{
    offsetPercent: number;
    positionLabel: string;
}>;

export type FenceReservedSpanViewModel = Readonly<{
    startPercent: number;
    widthPercent: number;
    label: string;
}>;

export type FenceSpacingSpanViewModel = Readonly<{
    rangeLabel: string;
    intervalCount: number;
    spacingLabel: string;
}>;

export type FenceSegmentVisualizationViewModel = Readonly<{
    number: number;
    lengthLabel: string;
    sharedStart: boolean;
    posts: readonly FencePostMarkerViewModel[];
    reservedSpans: readonly FenceReservedSpanViewModel[];
    spacingSpans: readonly FenceSpacingSpanViewModel[];
    positionSummary: string;
}>;

export type FencePostSpacingVisualizationViewModel = Readonly<{
    rendererKey: typeof FENCE_POST_SPACING_VISUALIZATION_ID;
    maximumSpacingLabel: string;
    segments: readonly FenceSegmentVisualizationViewModel[];
}>;

function isObject(value: VisualizationValue | undefined): value is VisualizationObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isArray(value: VisualizationValue | undefined): value is readonly VisualizationValue[] {
    return Array.isArray(value);
}

function numberValue(value: VisualizationValue | undefined): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new TypeError('Fence spacing visualization requires finite numeric data.');
    }
    return value;
}

function arrayValue(value: VisualizationValue | undefined): readonly VisualizationValue[] {
    if (!isArray(value)) {
        throw new TypeError('Fence spacing visualization requires array data.');
    }
    return value;
}

function lengthFormatter(unitSystem: UnitSystem): Readonly<{
    unit: 'ft' | 'm';
    symbol: string;
    format: (metres: number) => string;
}> {
    const unit = unitSystem === 'imperial' ? 'ft' : 'm';
    const symbol = getUnitDefinition(unit).symbol;
    return {
        unit,
        symbol,
        format: (metres) => `${formatWithPolicy(fromSi(metres, unit), 'spacing_layout')} ${symbol}`,
    };
}

export function createFencePostSpacingVisualizationViewModel(
    rendererKey: string,
    data: VisualizationObject,
    unitSystem: UnitSystem,
): FencePostSpacingVisualizationViewModel {
    if (rendererKey !== FENCE_POST_SPACING_VISUALIZATION_ID) {
        throw new TypeError('Unexpected fence spacing visualization renderer.');
    }

    const formatter = lengthFormatter(unitSystem);
    const maximumSpacing = numberValue(data.maximum_spacing_m);
    const segments = arrayValue(data.segments).map((candidate) => {
        if (!isObject(candidate)) {
            throw new TypeError('Fence spacing segment visualization is invalid.');
        }
        const number = numberValue(candidate.segment_number);
        const length = numberValue(candidate.length_m);
        const sharedStart = candidate.shared_start;
        if (typeof sharedStart !== 'boolean' || length <= 0) {
            throw new TypeError('Fence spacing segment visualization is incomplete.');
        }

        const posts = arrayValue(candidate.post_positions_m).map((position) => {
            const metres = numberValue(position);
            return {
                offsetPercent: (metres / length) * 100,
                positionLabel: formatter.format(metres),
            };
        });
        const reservedSpans = arrayValue(candidate.reserved_spans).map((span) => {
            if (!isObject(span)) {
                throw new TypeError('Reserved span visualization is invalid.');
            }
            const start = numberValue(span.start_m);
            const end = numberValue(span.end_m);
            return {
                startPercent: (start / length) * 100,
                widthPercent: ((end - start) / length) * 100,
                label: `${formatter.format(start)} to ${formatter.format(end)}`,
            };
        });
        const spacingSpans = arrayValue(candidate.spacing_spans).map((span) => {
            if (!isObject(span)) {
                throw new TypeError('Spacing span visualization is invalid.');
            }
            const start = numberValue(span.start_m);
            const end = numberValue(span.end_m);
            const intervalCount = numberValue(span.interval_count);
            const spacing = numberValue(span.actual_spacing_m);
            return {
                rangeLabel: `${formatter.format(start)}–${formatter.format(end)}`,
                intervalCount,
                spacingLabel: formatter.format(spacing),
            };
        });

        return {
            number,
            lengthLabel: formatter.format(length),
            sharedStart,
            posts,
            reservedSpans,
            spacingSpans,
            positionSummary: posts.map((post) => post.positionLabel).join(', '),
        };
    });

    return {
        rendererKey: FENCE_POST_SPACING_VISUALIZATION_ID,
        maximumSpacingLabel: formatter.format(maximumSpacing),
        segments,
    };
}
