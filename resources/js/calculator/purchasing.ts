import type { CostLine, Money } from './contracts.ts';
import { roundWithPolicy } from './precision.ts';

export type PackageOptimization = Readonly<{
    requiredQuantity: number;
    packageQuantity: number;
    packageCount: number;
    purchaseQuantity: number;
    surplusQuantity: number;
}>;

const PACKAGE_RATIO_TOLERANCE = 1e-12;

function assertNonNegativeFinite(value: number, label: string): void {
    if (!Number.isFinite(value) || value < 0) {
        throw new RangeError(`${label} must be a non-negative finite number.`);
    }
}

export function optimizePackages(requiredQuantity: number, packageQuantity: number): PackageOptimization {
    assertNonNegativeFinite(requiredQuantity, 'Required quantity');
    if (!Number.isFinite(packageQuantity) || packageQuantity <= 0) {
        throw new RangeError('Package quantity must be a positive finite number.');
    }

    const ratio = requiredQuantity / packageQuantity;
    const nearestInteger = Math.round(ratio);
    const isToleranceExact =
        nearestInteger >= 0 &&
        Math.abs(ratio - nearestInteger) <= PACKAGE_RATIO_TOLERANCE * Math.max(1, Math.abs(ratio));
    const packageCount = isToleranceExact ? nearestInteger : roundWithPolicy(ratio, 'whole_package_up');
    const purchaseQuantity = packageCount * packageQuantity;
    const normalizedRequiredQuantity = isToleranceExact ? purchaseQuantity : requiredQuantity;
    if (!Number.isFinite(purchaseQuantity) || purchaseQuantity < normalizedRequiredQuantity) {
        throw new RangeError('Package optimization exceeded the supported numeric range.');
    }

    return {
        requiredQuantity: normalizedRequiredQuantity,
        packageQuantity,
        packageCount,
        purchaseQuantity,
        surplusQuantity: purchaseQuantity - normalizedRequiredQuantity,
    };
}

export function currencyMinorUnitDigits(currency: string): number {
    if (!/^[A-Z]{3}$/.test(currency)) {
        throw new RangeError('Currency must be an ISO 4217 three-letter code.');
    }
    try {
        const resolvedDigits = new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions()
            .maximumFractionDigits;
        if (
            typeof resolvedDigits !== 'number' ||
            !Number.isSafeInteger(resolvedDigits) ||
            resolvedDigits < 0 ||
            resolvedDigits > 3
        ) {
            throw new RangeError('Currency minor-unit precision is unsupported.');
        }
        return resolvedDigits;
    } catch {
        throw new RangeError('Currency must be a supported ISO 4217 three-letter code.');
    }
}

export function parseMoneyToMinorUnits(value: string, currency: string): Money {
    const trimmed = value.trim();
    if (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
        throw new RangeError('Price must be a non-negative decimal amount without grouping separators.');
    }
    const digits = currencyMinorUnitDigits(currency);
    const [whole = '0', fraction = ''] = trimmed.split('.');
    if (fraction.length > digits) {
        throw new RangeError(`Price supports at most ${digits} decimal places for ${currency}.`);
    }
    const scale = 10n ** BigInt(digits);
    const paddedFraction = fraction.padEnd(digits, '0');
    const minorUnits = BigInt(whole) * scale + BigInt(paddedFraction || '0');
    if (minorUnits > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new RangeError('Price exceeds the supported minor-unit range.');
    }
    return { currency, minorUnits: Number(minorUnits) };
}

export function formatMoney(money: Money): string {
    const digits = currencyMinorUnitDigits(money.currency);
    if (!Number.isSafeInteger(money.minorUnits) || money.minorUnits < 0) {
        throw new RangeError('Money must use non-negative safe integer minor units.');
    }
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: money.currency,
        currencyDisplay: 'code',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    }).format(money.minorUnits / 10 ** digits);
}

export function calculateCostLine(key: string, label: string, quantity: number, unitPrice: Money): CostLine {
    assertNonNegativeFinite(quantity, 'Cost quantity');
    if (!Number.isSafeInteger(unitPrice.minorUnits) || unitPrice.minorUnits < 0) {
        throw new RangeError('Unit price must use non-negative safe integer minor units.');
    }
    if (!/^[A-Z]{3}$/.test(unitPrice.currency)) {
        throw new RangeError('Currency must be an ISO 4217 three-letter code.');
    }

    const totalMinorUnits = Math.round(quantity * unitPrice.minorUnits);
    if (!Number.isSafeInteger(totalMinorUnits) || totalMinorUnits < 0) {
        throw new RangeError('Calculated cost exceeds the supported minor-unit range.');
    }

    return {
        key,
        label,
        quantity,
        unitPrice,
        total: { currency: unitPrice.currency, minorUnits: totalMinorUnits },
    };
}
