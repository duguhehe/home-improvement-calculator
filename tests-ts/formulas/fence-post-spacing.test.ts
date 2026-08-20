import { describe, expect, it } from 'vitest';

import type { CalculationResult, VisualizationObject } from '../../resources/js/calculator/contracts.ts';
import { createCalculatorEngine } from '../../resources/js/calculator/create-engine.ts';
import {
    FENCE_POST_SPACING_DEFINITION_ID,
    FENCE_POST_SPACING_METRICS,
    LINEAR_EQUAL_SPACING_FORMULA_ID,
} from '../../resources/js/calculator/fence-post-spacing-identifiers.ts';
import { createFencePostSpacingVisualizationViewModel } from '../../resources/js/calculator/visualizations/fence-post-spacing.ts';
import { FENCE_POST_SPACING_GOLDEN_FIXTURES } from '../fixtures/golden/fence-post-spacing.ts';

type SegmentRaw = Readonly<{
    length: unknown;
    shared_start?: boolean;
    reserved_spans?: readonly Readonly<{ start: unknown; width: unknown }>[];
    fixed_positions?: readonly unknown[];
}>;

function calculate(
    segments: readonly SegmentRaw[],
    maximumSpacing: unknown,
    includeEndPosts = true,
    unitSystem: 'imperial' | 'metric' = 'imperial',
) {
    const unit = unitSystem === 'imperial' ? 'ft' : 'm';
    return createCalculatorEngine().calculate(
        FENCE_POST_SPACING_DEFINITION_ID,
        {
            segments: segments.map((segment) => ({
                ...segment,
                unit,
                shared_start: segment.shared_start ?? false,
                reserved_spans: segment.reserved_spans ?? [],
                fixed_positions: segment.fixed_positions ?? [],
            })),
            maximum_spacing: maximumSpacing,
            maximum_spacing_unit: unit,
            include_end_posts: includeEndPosts,
        },
        unitSystem,
    );
}

function metric(result: CalculationResult, key: string): number {
    const found = result.metrics.find((candidate) => candidate.key === key);
    if (!found) {
        throw new Error(`Missing metric ${key}.`);
    }
    return found.value;
}

function visualizationData(result: CalculationResult): VisualizationObject {
    if (!result.visualization) {
        throw new Error('Missing fence spacing visualization.');
    }
    return result.visualization.data;
}

describe('linear_equal_spacing_v1', () => {
    it('handles an exact multiple of maximum spacing', () => {
        const execution = calculate([{ length: '24 ft' }], '8 ft');

        expect(execution.result.ok).toBe(true);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.totalPosts)).toBe(4);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.intervals)).toBe(3);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.largestSpacing)).toBeCloseTo(2.4384, 12);
    });

    it('adds an interval and equalizes a non-exact run below the maximum', () => {
        const execution = calculate([{ length: '25 ft' }], '8 ft');
        const actualSpacing = metric(execution.result, FENCE_POST_SPACING_METRICS.largestSpacing);

        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.intervals)).toBe(4);
        expect(actualSpacing).toBeCloseTo(1.905, 12);
        expect(actualSpacing).toBeLessThanOrEqual(2.4384 + 1e-12);
    });

    it('uses one interval for a run shorter than the maximum', () => {
        const execution = calculate([{ length: '5 ft' }], '8 ft');

        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.totalPosts)).toBe(2);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.intervals)).toBe(1);
    });

    it('counts a connected corner once across multiple segments', () => {
        const execution = calculate([{ length: '16 ft' }, { length: '12 ft', shared_start: true }], '8 ft');

        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.totalPosts)).toBe(5);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.endPosts)).toBe(2);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.cornerPosts)).toBe(1);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.intermediatePosts)).toBe(2);
    });

    it('splits spacing around a reserved gate span', () => {
        const execution = calculate(
            [
                {
                    length: '30 ft',
                    reserved_spans: [{ start: '13 ft', width: '4 ft' }],
                },
            ],
            '8 ft',
        );
        const viewModel = createFencePostSpacingVisualizationViewModel(
            execution.result.visualization?.rendererKey ?? '',
            visualizationData(execution.result),
            'imperial',
        );

        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.totalPosts)).toBe(6);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.intervals)).toBe(4);
        expect(viewModel.segments[0]?.positionSummary).toBe('0 ft, 6.5 ft, 13 ft, 17 ft, 23.5 ft, 30 ft');
        expect(viewModel.segments[0]?.reservedSpans[0]?.label).toBe('13 ft to 17 ft');
    });

    it('splits a free span at a fixed intermediate post', () => {
        const execution = calculate([{ length: '20 ft', fixed_positions: ['7 ft'] }], '8 ft');
        const viewModel = createFencePostSpacingVisualizationViewModel(
            execution.result.visualization?.rendererKey ?? '',
            visualizationData(execution.result),
            'imperial',
        );

        expect(viewModel.segments[0]?.positionSummary).toBe('0 ft, 7 ft, 13.5 ft, 20 ft');
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.totalPosts)).toBe(4);
    });

    it('warns explicitly when a reserved span extends beyond the segment', () => {
        const execution = calculate([{ length: '10 ft', reserved_spans: [{ start: '8 ft', width: '4 ft' }] }], '8 ft');

        expect(execution.result.ok).toBe(true);
        expect(execution.result.warnings).toContainEqual(
            expect.objectContaining({ code: 'reserved_span_exceeds_segment', severity: 'caution' }),
        );
    });

    it('rejects a fixed post outside the run', () => {
        const execution = calculate([{ length: '20 ft', fixed_positions: ['25 ft'] }], '8 ft');

        expect(execution.result.ok).toBe(false);
        expect(execution.result.errors[0]).toMatchObject({ code: 'fixed_position_outside_segment' });
    });

    it('can exclude existing terminal end posts without removing shared corners', () => {
        const execution = calculate([{ length: '16 ft' }, { length: '12 ft', shared_start: true }], '8 ft', false);

        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.totalPosts)).toBe(3);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.endPosts)).toBe(0);
        expect(metric(execution.result, FENCE_POST_SPACING_METRICS.cornerPosts)).toBe(1);
    });

    it.each([
        { label: 'zero', segments: [{ length: '0 ft' }], spacing: '8 ft' },
        { label: 'negative', segments: [{ length: '-1 ft' }], spacing: '8 ft' },
        { label: 'empty', segments: [{ length: '' }], spacing: '8 ft' },
        { label: 'malformed', segments: [{ length: 'twenty' }], spacing: '8 ft' },
        { label: 'ambiguous feet', segments: [{ length: '12' }], spacing: '8 ft' },
        { label: 'extreme', segments: [{ length: '40000 ft' }], spacing: '8 ft' },
        { label: 'invalid spacing', segments: [{ length: '20 ft' }], spacing: 'NaN' },
        { label: 'NaN state', segments: [{ length: Number.NaN }], spacing: '8 ft' },
        { label: 'infinite state', segments: [{ length: '20 ft' }], spacing: Number.POSITIVE_INFINITY },
    ])('rejects $label input before formula execution', ({ segments, spacing }) => {
        const execution = calculate(segments, spacing);

        expect(execution.result.ok).toBe(false);
        expect(execution.result.metrics).toEqual([]);
        expect(execution.result.errors.length).toBeGreaterThan(0);
    });

    it.each(['0.1', '0.5', '1', '2.4384', '9.99', '100'])(
        'never exceeds the maximum for metric runs (%s m)',
        (maximum) => {
            const execution = calculate([{ length: '47.123' }], maximum, true, 'metric');
            const actualSpacing = metric(execution.result, FENCE_POST_SPACING_METRICS.largestSpacing);

            expect(actualSpacing).toBeLessThanOrEqual(Number(maximum) + 1e-10);
        },
    );

    it('accepts inclusive safe-range boundaries', () => {
        const minimum = calculate([{ length: '0.01' }], '0.1', true, 'metric');
        const maximum = calculate([{ length: '10000' }], '100', true, 'metric');

        expect(minimum.result.ok).toBe(true);
        expect(metric(minimum.result, FENCE_POST_SPACING_METRICS.totalPosts)).toBe(2);
        expect(maximum.result.ok).toBe(true);
        expect(metric(maximum.result, FENCE_POST_SPACING_METRICS.intervals)).toBe(100);
    });

    it('matches independently specified Imperial and Metric golden fixtures', () => {
        const [imperial, metricFixture] = FENCE_POST_SPACING_GOLDEN_FIXTURES;
        if (!imperial || !metricFixture) {
            throw new Error('Fence spacing equivalence fixtures are missing.');
        }
        const imperialResult = createCalculatorEngine().calculate(
            imperial.calculatorKey,
            imperial.input,
            imperial.unitSystem,
        ).result;
        const metricResult = createCalculatorEngine().calculate(
            metricFixture.calculatorKey,
            metricFixture.input,
            metricFixture.unitSystem,
        ).result;

        expect(metric(imperialResult, FENCE_POST_SPACING_METRICS.totalPosts)).toBe(
            metric(metricResult, FENCE_POST_SPACING_METRICS.totalPosts),
        );
        expect(metric(imperialResult, FENCE_POST_SPACING_METRICS.largestSpacing)).toBeCloseTo(
            metric(metricResult, FENCE_POST_SPACING_METRICS.largestSpacing),
            12,
        );
        expect(imperialResult.formula).toEqual({ key: LINEAR_EQUAL_SPACING_FORMULA_ID, version: '1.0.0' });
    });

    it('executes without a DOM or HTML dependency', () => {
        expect(globalThis.document).toBeUndefined();
        const execution = calculate([{ length: '24 ft' }], '8 ft');
        expect(execution.result.ok).toBe(true);
    });
});
