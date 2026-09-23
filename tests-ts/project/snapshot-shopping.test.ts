import { describe, expect, it } from 'vitest';

import { createCalculatorEngine } from '../../resources/js/calculator/create-engine.ts';
import { FLOORING_BOX_DEFINITION } from '../../resources/js/calculator/definitions/flooring-box.ts';
import { FLOORING_BOX_METRICS } from '../../resources/js/calculator/flooring-box-identifiers.ts';
import { convertUnit } from '../../resources/js/calculator/units.ts';
import {
    compareProjectSnapshots,
    createProjectSnapshot,
    parseProjectSnapshot,
    restoreProjectInputs,
} from '../../resources/js/project/snapshot.ts';
import {
    consolidateProjectShopping,
    materialCompatibilityKey,
    type MaterialSelection,
    type ProjectShoppingSource,
} from '../../resources/js/project/shopping.ts';
import { FLOORING_BOX_GOLDEN_FIXTURES } from '../fixtures/golden/flooring-box.ts';

const manifest = { schemaVersion: '1.3.0', digest: 'a'.repeat(64) };
const imperial = FLOORING_BOX_GOLDEN_FIXTURES[0]!;
const metric = FLOORING_BOX_GOLDEN_FIXTURES[1]!;

function snapshot(fixture = imperial) {
    const execution = createCalculatorEngine().calculate(fixture.calculatorKey, fixture.input, fixture.unitSystem);
    expect(execution.result.ok).toBe(true);
    return createProjectSnapshot(FLOORING_BOX_DEFINITION, fixture.input, fixture.unitSystem, execution, manifest);
}

function source(itemId: string, fixture = imperial, selection: MaterialSelection = {}): ProjectShoppingSource {
    return {
        itemId,
        snapshotId: `snapshot-${itemId}`,
        snapshot: snapshot(fixture),
        selections: { flooring_boxes: selection },
    };
}

const sameProduct = {
    productIdentity: 'confirmed-product-1',
    specification: '20 ft2 per box',
    packageType: 'box',
    region: 'US',
};

describe('Stage 7 immutable project snapshots', () => {
    it('round-trips a valid result with inputs, versions, provenance, and renderer data', () => {
        const saved = snapshot();
        const parsed = parseProjectSnapshot(JSON.parse(JSON.stringify(saved)));
        expect(parsed).toEqual(saved);
        expect(parsed.formula).toEqual(parsed.result.provenance.formula);
        expect(parsed.definition.version).toBe('1.0.0');
        expect(restoreProjectInputs(parsed)).toEqual({ unitSystem: 'imperial', rawInput: imperial.input });
    });

    it('preserves the same physical included area after Imperial/Metric restoration', () => {
        const a = snapshot(imperial);
        const b = snapshot(metric);
        const areaA = a.result.metrics.find((value) => value.key === FLOORING_BOX_METRICS.netArea)?.value;
        const areaB = b.result.metrics.find((value) => value.key === FLOORING_BOX_METRICS.netArea)?.value;
        expect(areaA).toBeCloseTo(areaB ?? NaN, 10);
        expect(a.unitSystem).toBe('imperial');
        expect(b.unitSystem).toBe('metric');
    });

    it('rejects unknown versions, extra fields, non-finite data, and HTML', () => {
        const saved = snapshot();
        expect(() => parseProjectSnapshot({ ...saved, schemaVersion: '9.0.0' })).toThrow();
        expect(() => parseProjectSnapshot({ ...saved, extra: 'not allowed' })).toThrow();
        expect(() => parseProjectSnapshot({ ...saved, normalizedInput: { unsafe: Infinity } })).toThrow();
        expect(() => parseProjectSnapshot({ ...saved, rawInput: { name: '<script>' } })).toThrow();
    });

    it('compares a candidate without mutating the historical snapshot', () => {
        const old = snapshot();
        const candidate = snapshot(metric);
        const before = JSON.stringify(old);
        const differences = compareProjectSnapshots(old, candidate);
        expect(differences.length).toBeGreaterThan(0);
        expect(differences.every((difference) => !difference.beforeDisplay.includes('currency_minor'))).toBe(true);
        expect(
            differences.every((difference) => difference.beforeDisplay !== '' && difference.afterDisplay !== ''),
        ).toBe(true);
        expect(JSON.stringify(old)).toBe(before);
        expect(() => compareProjectSnapshots(old, { ...candidate, calculatorKey: 'other' })).toThrow();
    });
});

describe('Stage 7 material compatibility and shopping', () => {
    it('consolidates explicitly identical products before rounding whole packages', () => {
        const list = consolidateProjectShopping(
            [source('one', imperial, sameProduct), source('two', imperial, sameProduct)],
            2,
        );
        expect(list.lines).toHaveLength(1);
        expect(list.lines[0]?.packageCount).toBe(12);
        expect(list.lines[0]?.purchaseQuantity).toBeGreaterThanOrEqual(list.lines[0]?.requiredQuantity ?? Infinity);
        expect(list.lines[0]?.sourceItemIds).toEqual(['one', 'two']);
        expect(list.lines[0]?.sourceSnapshotIds).toEqual(['snapshot-one', 'snapshot-two']);
    });

    it('does not merge generic labels without an explicit product identity and specification', () => {
        const list = consolidateProjectShopping([source('one'), source('two')], 2);
        expect(list.lines).toHaveLength(2);
        expect(list.lines[0]?.label).toBe(list.lines[1]?.label);
    });

    it.each([
        [{ ...sameProduct, specification: 'different plank size' }, 'specification'],
        [{ ...sameProduct, packageType: 'pallet' }, 'package type'],
        [{ ...sameProduct, region: 'CA' }, 'region'],
        [{ ...sameProduct, attributes: { thickness: '8mm' } }, 'product attribute'],
        [{ ...sameProduct, pricePerPackage: '2.00', currency: 'USD' }, 'price'],
    ] as const)('keeps incompatible %s separate (%s)', (selection, reason) => {
        const list = consolidateProjectShopping(
            [source('one', imperial, sameProduct), source('two', imperial, selection)],
            2,
        );
        expect(list.lines, reason).toHaveLength(2);
    });

    it('uses safe minor units and exact package boundaries', () => {
        const selected = { ...sameProduct, pricePerPackage: '0.10', currency: 'USD' };
        const list = consolidateProjectShopping(
            [source('one', imperial, selected), source('two', imperial, selected)],
            2,
        );
        expect(list.lines[0]?.packageCount).toBe(12);
        expect(list.lines[0]?.estimatedCost).toEqual({ currency: 'USD', minorUnits: 120 });
        expect(list.overallEstimate).toEqual({ currency: 'USD', minorUnits: 120 });
    });

    it('rounds up when combined demand passes a package boundary', () => {
        const first = source('one', imperial, sameProduct);
        const second = source('two', imperial, sameProduct);
        const raised = {
            ...second,
            snapshot: {
                ...second.snapshot,
                result: {
                    ...second.snapshot.result,
                    shoppingList: [{ ...second.snapshot.result.shoppingList[0]!, requiredQuantity: 0.01 }],
                },
            },
        };
        const list = consolidateProjectShopping([first, raised], 2);
        expect(list.lines[0]?.packageCount).toBe(7);
    });

    it('keeps missing prices unpriced and does not invent an overall estimate', () => {
        const list = consolidateProjectShopping([source('one')], 1);
        expect(list.unpricedCount).toBe(1);
        expect(list.lines[0]?.displayCost).toBe('Unpriced');
        expect(list.overallEstimate).toBeUndefined();
    });

    it('does not combine currencies or average different package prices', () => {
        const usd = { ...sameProduct, pricePerPackage: '1.00', currency: 'USD' };
        const eur = { ...sameProduct, pricePerPackage: '1.00', currency: 'EUR' };
        const result = consolidateProjectShopping([source('one', imperial, usd), source('two', imperial, eur)], 2);
        expect(result.lines).toHaveLength(2);
        expect(result.subtotals).toHaveLength(2);
        expect(result.overallEstimate).toBeUndefined();
        const item = source('one').snapshot.result.shoppingList[0]!;
        expect(materialCompatibilityKey(item, usd, 'one', 1, { currency: 'USD', minorUnits: 100 })).not.toBe(
            materialCompatibilityKey(item, { ...usd, pricePerPackage: '2.00' }, 'one', 1, {
                currency: 'USD',
                minorUnits: 200,
            }),
        );
    });

    it('produces a deterministic new source version after removing or updating an item', () => {
        const initial = consolidateProjectShopping([source('one'), source('two')], 2);
        const updated = consolidateProjectShopping([source('one')], 3);
        expect(initial.sourceSnapshotIds).toEqual(['snapshot-one', 'snapshot-two']);
        expect(updated.sourceSnapshotIds).toEqual(['snapshot-one']);
        expect(updated.sourceRevision).toBe(3);
    });

    it('converts compatible area units but rejects cross-dimension conversion', () => {
        expect(convertUnit(1, 'ft2', 'm2')).toBeCloseTo(0.09290304, 12);
        expect(() => convertUnit(1, 'ft2', 'kg')).toThrow();
        expect(() =>
            consolidateProjectShopping(
                [source('one', imperial, { ...sameProduct, packageQuantity: 20, packageUnit: 'kg' })],
                1,
            ),
        ).toThrow('Package capacity must use a compatible material unit.');
    });

    it('rejects a package price when no capacity is known', () => {
        const item = source('one');
        const withoutPackage = {
            ...item,
            snapshot: {
                ...item.snapshot,
                result: {
                    ...item.snapshot.result,
                    shoppingList: item.snapshot.result.shoppingList.map((line) => ({
                        ...line,
                        packageCount: undefined,
                    })),
                },
            },
            selections: { flooring_boxes: { pricePerPackage: '9.99', currency: 'USD' } },
        };
        expect(() => consolidateProjectShopping([withoutPackage], 1)).toThrow(
            'A package price requires a known package capacity.',
        );
    });
});
