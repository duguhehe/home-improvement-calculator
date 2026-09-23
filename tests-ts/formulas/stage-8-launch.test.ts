import { describe, expect, it } from 'vitest';

import { CALCULATOR_DEFINITIONS, FORMULA_PLUGINS } from '../../resources/js/calculator/catalog.ts';
import { createCalculatorEngine } from '../../resources/js/calculator/create-engine.ts';
import { STAGE8_CALCULATOR_DEFINITIONS } from '../../resources/js/calculator/definitions/stage-8-launch.ts';
import {
    createProjectSnapshot,
    parseProjectSnapshot,
    restoreProjectInputs,
} from '../../resources/js/project/snapshot.ts';
import { STAGE8_LAUNCH_GOLDEN_FIXTURES } from '../fixtures/golden/stage-8-launch.ts';

const engine = createCalculatorEngine();

describe('Stage 8 launch calculator bindings', () => {
    it('contains exactly 20 public calculators plus the development fixture and four production families', () => {
        expect(CALCULATOR_DEFINITIONS.filter((definition) => definition.visibility === 'public')).toHaveLength(20);
        expect(CALCULATOR_DEFINITIONS.filter((definition) => definition.visibility === 'development')).toHaveLength(1);
        expect(STAGE8_CALCULATOR_DEFINITIONS).toHaveLength(16);
        expect(
            FORMULA_PLUGINS.filter((plugin) => plugin.key !== 'stage1_dummy_passthrough')
                .map((plugin) => plugin.key)
                .sort(),
        ).toEqual(['coverage_package_v1', 'fastener_grid_v1', 'layer_volume_v1', 'linear_equal_spacing_v1']);
    });

    it('provides three independently specified normal fixtures for every Stage 8 calculator', () => {
        for (const definition of STAGE8_CALCULATOR_DEFINITIONS) {
            expect(
                STAGE8_LAUNCH_GOLDEN_FIXTURES.filter((fixture) => fixture.calculatorKey === definition.key),
                definition.key,
            ).toHaveLength(3);
        }
    });

    it.each(STAGE8_LAUNCH_GOLDEN_FIXTURES)(
        'passes golden fixture $id through normalization, formula, and renderer',
        (fixture) => {
            expect(globalThis.document).toBeUndefined();
            const execution = engine.calculate(fixture.calculatorKey, fixture.input, fixture.unitSystem);
            expect(execution.result.ok).toBe(true);
            for (const expected of fixture.expectedMetrics) {
                const metric = execution.result.metrics.find((candidate) => candidate.key === expected.key);
                expect(metric, `${fixture.id}:${expected.key}`).toBeDefined();
                expect(metric?.value).toBeCloseTo(expected.siValue, expected.tolerance === undefined ? 10 : 8);
            }
            expect(execution.result.shoppingList.every((line) => line.purchaseQuantity >= line.requiredQuantity)).toBe(
                true,
            );
        },
    );

    it.each(STAGE8_CALCULATOR_DEFINITIONS)('rejects empty and non-finite input for $key', (definition) => {
        expect(engine.calculate(definition.key, {}, 'imperial').result.ok).toBe(false);
        const first = definition.fields[0];
        expect(first).toBeDefined();
        expect(engine.calculate(definition.key, { [first!.key]: 'Infinity' }, 'imperial').result.ok).toBe(false);
    });

    it('rejects calculator-specific unsafe combinations without silently changing inputs', () => {
        expect(
            engine.calculate(
                'fence_post_concrete',
                {
                    hole_count: '1',
                    hole_diameter: '8',
                    hole_depth: '3',
                    post_diameter: '8',
                    waste_percentage: '0',
                },
                'imperial',
            ).result.errors,
        ).toContainEqual(expect.objectContaining({ field: 'post_diameter', code: 'post_not_smaller_than_hole' }));

        expect(
            engine.calculate(
                'flooring_waste',
                {
                    gross_area: '100',
                    allowance_percentage: '10',
                    package_price: '10.00',
                    currency: 'USD',
                },
                'imperial',
            ).result.errors,
        ).toContainEqual(expect.objectContaining({ field: 'package_capacity', code: 'capacity_required_for_price' }));

        expect(
            engine.calculate(
                'fence_picket_spacing',
                {
                    run_length: '10',
                    member_width: '6',
                    maximum_gap: '1',
                    package_capacity: '2.5',
                },
                'imperial',
            ).result.errors,
        ).toContainEqual(
            expect.objectContaining({ field: 'package_capacity', code: 'whole_package_capacity_required' }),
        );

        expect(
            engine.calculate(
                'tile_grout',
                {
                    gross_area: '100',
                    tile_length: '1',
                    tile_width: '1',
                    joint_width: '2',
                    joint_depth: '0.25',
                    waste_percentage: '0',
                },
                'imperial',
            ).result.errors,
        ).toContainEqual(expect.objectContaining({ field: 'joint_width', code: 'joint_too_wide' }));
    });

    it('keeps optional cost absent and calculates supplied prices in integer minor units', () => {
        const noPrice = engine.calculate(
            'tile_box',
            {
                gross_area: '100',
                allowance_percentage: '0',
                package_capacity: '25',
            },
            'imperial',
        );
        expect(noPrice.result.ok).toBe(true);
        expect(noPrice.result.metrics.some((metric) => metric.key === 'total_cost')).toBe(false);
        expect(noPrice.result.shoppingList[0]?.estimatedCost).toBeUndefined();

        const priced = engine.calculate(
            'tile_box',
            {
                gross_area: '100',
                allowance_percentage: '0',
                package_capacity: '25',
                package_price: '0.10',
                currency: 'USD',
            },
            'imperial',
        );
        expect(priced.result.ok).toBe(true);
        expect(priced.result.metrics.find((metric) => metric.key === 'total_cost')?.value).toBe(40);
        expect(priced.result.shoppingList[0]?.estimatedCost).toEqual({ currency: 'USD', minorUnits: 40 });
    });

    it.each(STAGE8_CALCULATOR_DEFINITIONS)(
        'round-trips $key through the immutable Project snapshot contract',
        (definition) => {
            const fixture = STAGE8_LAUNCH_GOLDEN_FIXTURES.find(
                (candidate) => candidate.calculatorKey === definition.key,
            )!;
            const execution = engine.calculate(definition.key, fixture.input, fixture.unitSystem);
            const snapshot = createProjectSnapshot(
                definition,
                fixture.input,
                fixture.unitSystem,
                execution,
                {
                    schemaVersion: '1.4.0',
                    digest: 'b'.repeat(64),
                },
                '2026-09-23T00:00:00.000Z',
            );
            const parsed = parseProjectSnapshot(JSON.parse(JSON.stringify(snapshot)));
            expect(parsed.calculatorKey).toBe(definition.key);
            expect(restoreProjectInputs(parsed)).toEqual({ unitSystem: fixture.unitSystem, rawInput: fixture.input });
            expect(parsed.result.shoppingList.length).toBeGreaterThan(0);
        },
    );
});
