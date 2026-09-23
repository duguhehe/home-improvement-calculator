import type { Money, ShoppingListItem, UnitCode, VersionRef } from '../calculator/contracts.ts';
import { formatMoney, optimizePackages, parseMoneyToMinorUnits } from '../calculator/purchasing.ts';
import { getUnitDefinition, toSi } from '../calculator/units.ts';
import type { ProjectItemSnapshotV1 } from './snapshot.ts';

export const PROJECT_SHOPPING_SCHEMA_VERSION = '1.0.0';

export type MaterialSelection = Readonly<{
    productIdentity?: string;
    specification?: string;
    packageType?: string;
    region?: string;
    attributes?: Readonly<Record<string, string>>;
    packageQuantity?: number;
    packageUnit?: UnitCode;
    pricePerPackage?: string;
    currency?: string;
}>;

export type ProjectShoppingSource = Readonly<{
    itemId: string;
    snapshotId: string;
    snapshot: ProjectItemSnapshotV1;
    selections: Readonly<Record<string, MaterialSelection>>;
}>;

export type ConsolidatedShoppingLine = Readonly<{
    compatibilityKey: string;
    materialKey: string;
    label: string;
    unit: UnitCode;
    requiredQuantity: number;
    purchaseQuantity: number;
    packageQuantity?: number;
    packageCount?: number;
    unitPrice?: Money;
    estimatedCost?: Money;
    priced: boolean;
    sourceItemIds: readonly string[];
    sourceSnapshotIds: readonly string[];
    sourceLineKeys: readonly string[];
    specification: string;
    region: string;
    displayRequired: string;
    displayPurchased: string;
    displayCost: string;
}>;

export type ProjectShoppingViewModel = Readonly<{
    schemaVersion: typeof PROJECT_SHOPPING_SCHEMA_VERSION;
    sourceRevision: number;
    sourceSnapshotIds: readonly string[];
    lines: readonly ConsolidatedShoppingLine[];
    subtotals: readonly Money[];
    overallEstimate?: Money;
    unpricedCount: number;
    subtotalLabels: readonly string[];
    overallLabel: string;
    sourceSelections: Readonly<Record<string, Readonly<Record<string, MaterialSelection>>>>;
}>;

function canonicalAttributes(attributes: Readonly<Record<string, string>> | undefined): readonly [string, string][] {
    return Object.entries(attributes ?? {}).sort(([a], [b]) => a.localeCompare(b));
}

function normalizedQuantity(value: number, unit: UnitCode): number {
    if (!Number.isFinite(value) || value < 0)
        throw new RangeError('Material quantity must be non-negative and finite.');
    const category = getUnitDefinition(unit).category;
    if (category === 'currency' || category === 'ratio' || category === 'density') {
        throw new TypeError('Unsupported shopping-list unit.');
    }
    const normalized = toSi(value, unit);
    if (!Number.isFinite(normalized)) throw new RangeError('Material quantity exceeds the safe range.');
    return normalized;
}

function baseUnit(unit: UnitCode): UnitCode {
    switch (getUnitDefinition(unit).category) {
        case 'length':
            return 'm';
        case 'area':
            return 'm2';
        case 'volume':
            return 'm3';
        case 'mass':
            return 'kg';
        case 'count':
            return 'each';
        case 'package':
            return 'package';
        default:
            throw new TypeError('Unsupported shopping-list unit.');
    }
}

export function materialCompatibilityKey(
    line: ShoppingListItem,
    selection: MaterialSelection,
    itemId: string,
    packageQuantity: number | undefined,
    unitPrice: Money | undefined,
): string {
    const identity = selection.productIdentity?.trim();
    const specification = selection.specification?.trim();
    // Generic calculator labels are not product identities. Without both explicit fields,
    // an item can consolidate only its own duplicate paths, never another product.
    const scope = identity && specification ? ['confirmed', identity, specification] : ['item', itemId, line.key];
    const packageRef: VersionRef | undefined = line.packageRef;
    return JSON.stringify([
        line.key,
        scope,
        baseUnit(line.unit),
        selection.packageType?.trim() ?? packageRef?.key ?? '',
        packageRef?.version ?? '',
        packageQuantity ?? null,
        selection.region?.trim() ?? '',
        canonicalAttributes(selection.attributes),
        unitPrice?.currency ?? null,
        unitPrice?.minorUnits ?? null,
    ]);
}

type MutableLine = {
    compatibilityKey: string;
    materialKey: string;
    label: string;
    unit: UnitCode;
    requiredQuantity: number;
    purchaseQuantity: number;
    packageQuantity?: number;
    packageCount?: number;
    unitPrice?: Money;
    estimatedCost?: Money;
    priced: boolean;
    sourceItemIds: string[];
    sourceSnapshotIds: string[];
    sourceLineKeys: string[];
    specification: string;
    region: string;
    displayRequired: string;
    displayPurchased: string;
    displayCost: string;
};

function sourcePackageQuantity(item: ShoppingListItem): number | undefined {
    if (item.packageCount === undefined) return undefined;
    if (!Number.isSafeInteger(item.packageCount) || item.packageCount <= 0)
        throw new RangeError('Package count is invalid.');
    const quantity = normalizedQuantity(item.purchaseQuantity, item.unit) / item.packageCount;
    if (!Number.isFinite(quantity) || quantity <= 0) throw new RangeError('Package capacity is invalid.');
    return quantity;
}

function sourceUnitPrice(item: ShoppingListItem): Money | undefined {
    if (!item.estimatedCost || item.packageCount === undefined) return undefined;
    const amount = item.estimatedCost.minorUnits;
    if (!Number.isSafeInteger(amount) || amount < 0 || amount % item.packageCount !== 0) {
        throw new RangeError('A package price cannot be recovered safely from the calculator result.');
    }
    return { currency: item.estimatedCost.currency, minorUnits: amount / item.packageCount };
}

export function consolidateProjectShopping(
    sources: readonly ProjectShoppingSource[],
    sourceRevision: number,
): ProjectShoppingViewModel {
    if (!Number.isSafeInteger(sourceRevision) || sourceRevision < 0)
        throw new RangeError('Project revision is invalid.');
    const grouped = new Map<string, MutableLine>();
    for (const source of sources) {
        if (!source.snapshot.result.ok) throw new TypeError('Invalid result cannot enter a project shopping list.');
        for (const item of source.snapshot.result.shoppingList) {
            const selection = source.selections[item.key] ?? {};
            const sourceQuantity = sourcePackageQuantity(item);
            if (
                selection.packageQuantity !== undefined &&
                getUnitDefinition(selection.packageUnit ?? item.unit).category !== getUnitDefinition(item.unit).category
            ) {
                throw new TypeError('Package capacity must use a compatible material unit.');
            }
            const selectedQuantity =
                selection.packageQuantity === undefined
                    ? undefined
                    : normalizedQuantity(selection.packageQuantity, selection.packageUnit ?? item.unit);
            const packageQuantity = selectedQuantity ?? sourceQuantity;
            const unitPrice =
                selection.pricePerPackage === undefined || selection.pricePerPackage.trim() === ''
                    ? sourceUnitPrice(item)
                    : parseMoneyToMinorUnits(selection.pricePerPackage, selection.currency ?? '');
            if (unitPrice !== undefined && packageQuantity === undefined) {
                throw new TypeError('A package price requires a known package capacity.');
            }
            const key = materialCompatibilityKey(item, selection, source.itemId, packageQuantity, unitPrice);
            const required = normalizedQuantity(item.requiredQuantity, item.unit);
            const existing = grouped.get(key);
            if (existing) {
                existing.requiredQuantity += required;
                if (!Number.isFinite(existing.requiredQuantity))
                    throw new RangeError('Consolidated material quantity exceeds the safe range.');
                existing.sourceItemIds.push(source.itemId);
                existing.sourceSnapshotIds.push(source.snapshotId);
                existing.sourceLineKeys.push(item.key);
            } else {
                grouped.set(key, {
                    compatibilityKey: key,
                    materialKey: item.key,
                    label: item.label,
                    unit: baseUnit(item.unit),
                    requiredQuantity: required,
                    purchaseQuantity: required,
                    ...(packageQuantity === undefined ? {} : { packageQuantity }),
                    ...(unitPrice === undefined ? {} : { unitPrice }),
                    priced: false,
                    sourceItemIds: [source.itemId],
                    sourceSnapshotIds: [source.snapshotId],
                    sourceLineKeys: [item.key],
                    specification: selection.specification?.trim() ?? '',
                    region: selection.region?.trim() ?? '',
                    displayRequired: '',
                    displayPurchased: '',
                    displayCost: '',
                });
            }
        }
    }
    const lines = [...grouped.values()].sort((a, b) => a.compatibilityKey.localeCompare(b.compatibilityKey));
    const subtotals = new Map<string, bigint>();
    for (const line of lines) {
        if (line.packageQuantity !== undefined) {
            const plan = optimizePackages(line.requiredQuantity, line.packageQuantity);
            line.packageCount = plan.packageCount;
            line.purchaseQuantity = plan.purchaseQuantity;
        }
        if (line.unitPrice && line.packageCount !== undefined) {
            const total = BigInt(line.unitPrice.minorUnits) * BigInt(line.packageCount);
            if (total > BigInt(Number.MAX_SAFE_INTEGER))
                throw new RangeError('Shopping cost exceeds safe minor units.');
            line.estimatedCost = { currency: line.unitPrice.currency, minorUnits: Number(total) };
            line.priced = true;
            subtotals.set(line.unitPrice.currency, (subtotals.get(line.unitPrice.currency) ?? 0n) + total);
        }
        line.sourceItemIds = [...new Set(line.sourceItemIds)].sort();
        line.sourceSnapshotIds = [...new Set(line.sourceSnapshotIds)].sort();
        line.sourceLineKeys = [...new Set(line.sourceLineKeys)].sort();
        line.displayRequired = `${Number(line.requiredQuantity.toFixed(6))} ${line.unit}`;
        line.displayPurchased = `${Number(line.purchaseQuantity.toFixed(6))} ${line.unit}`;
        line.displayCost = line.estimatedCost ? formatMoney(line.estimatedCost) : 'Unpriced';
    }
    const totals = [...subtotals.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([currency, minorUnits]) => {
            if (minorUnits > BigInt(Number.MAX_SAFE_INTEGER))
                throw new RangeError('Shopping subtotal exceeds safe minor units.');
            return { currency, minorUnits: Number(minorUnits) };
        });
    const unpricedCount = lines.filter((line) => !line.priced).length;
    const sourceSnapshotIds = [...new Set(sources.map((source) => source.snapshotId))].sort();
    const overallEstimate = unpricedCount === 0 && totals.length === 1 ? totals[0] : undefined;
    return {
        schemaVersion: PROJECT_SHOPPING_SCHEMA_VERSION,
        sourceRevision,
        sourceSnapshotIds,
        lines,
        subtotals: totals,
        ...(overallEstimate ? { overallEstimate } : {}),
        unpricedCount,
        subtotalLabels: totals.map(formatMoney),
        overallLabel: overallEstimate ? formatMoney(overallEstimate) : 'No single complete overall estimate',
        sourceSelections: Object.fromEntries(sources.map((source) => [source.itemId, source.selections])),
    };
}

export function shoppingCostLabel(line: ConsolidatedShoppingLine): string {
    return line.estimatedCost ? formatMoney(line.estimatedCost) : 'Unpriced';
}
