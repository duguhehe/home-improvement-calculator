import {
    FENCE_POST_SPACING_DEFINITION_ID,
    FENCE_POST_SPACING_METRICS,
    LINEAR_EQUAL_SPACING_FORMULA_ID,
} from '../../../resources/js/calculator/fence-post-spacing-identifiers.ts';
import type { GoldenFixture } from './types.ts';

const FORMULA = { key: LINEAR_EQUAL_SPACING_FORMULA_ID, version: '1.0.0' } as const;

export const FENCE_POST_SPACING_GOLDEN_FIXTURES: readonly GoldenFixture[] = [
    {
        id: 'fence_spacing_imperial_non_exact',
        calculatorKey: FENCE_POST_SPACING_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            segments: [
                {
                    length: '25 ft',
                    unit: 'ft',
                    shared_start: false,
                    reserved_spans: [],
                    fixed_positions: [],
                },
            ],
            maximum_spacing: '8 ft',
            maximum_spacing_unit: 'ft',
            include_end_posts: true,
        },
        expectedMetrics: [
            { key: FENCE_POST_SPACING_METRICS.totalPosts, siValue: 5 },
            { key: FENCE_POST_SPACING_METRICS.intervals, siValue: 4 },
            {
                key: FENCE_POST_SPACING_METRICS.largestSpacing,
                siValue: 1.905,
                displayValue: '6.25',
                displayUnit: 'ft',
            },
        ],
    },
    {
        id: 'fence_spacing_metric_equivalent',
        calculatorKey: FENCE_POST_SPACING_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'metric',
        input: {
            segments: [
                {
                    length: '7.62',
                    unit: 'm',
                    shared_start: false,
                    reserved_spans: [],
                    fixed_positions: [],
                },
            ],
            maximum_spacing: '2.4384',
            maximum_spacing_unit: 'm',
            include_end_posts: true,
        },
        expectedMetrics: [
            { key: FENCE_POST_SPACING_METRICS.totalPosts, siValue: 5 },
            { key: FENCE_POST_SPACING_METRICS.intervals, siValue: 4 },
            {
                key: FENCE_POST_SPACING_METRICS.largestSpacing,
                siValue: 1.905,
                displayValue: '1.905',
                displayUnit: 'm',
            },
        ],
    },
    {
        id: 'fence_spacing_connected_corner',
        calculatorKey: FENCE_POST_SPACING_DEFINITION_ID,
        definitionVersion: '1.0.0',
        formula: FORMULA,
        unitSystem: 'imperial',
        input: {
            segments: [
                {
                    length: '16 ft',
                    unit: 'ft',
                    shared_start: false,
                    reserved_spans: [],
                    fixed_positions: [],
                },
                {
                    length: '12 ft',
                    unit: 'ft',
                    shared_start: true,
                    reserved_spans: [],
                    fixed_positions: [],
                },
            ],
            maximum_spacing: '8 ft',
            maximum_spacing_unit: 'ft',
            include_end_posts: true,
        },
        expectedMetrics: [
            { key: FENCE_POST_SPACING_METRICS.totalPosts, siValue: 5 },
            { key: FENCE_POST_SPACING_METRICS.intervals, siValue: 4 },
            {
                key: FENCE_POST_SPACING_METRICS.largestSpacing,
                siValue: 2.4384,
                displayValue: '8',
                displayUnit: 'ft',
            },
        ],
    },
];
