import type { CostLine, Money } from './contracts.ts';
import { roundWithPolicy } from './precision.ts';

export type PackageOptimization = Readonly<{
    requiredQuantity: number;
    packageQuantity: number;
    packageCount: number;
    purchaseQuantity: number;
    surplusQuantity: number;
}>;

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

    const packageCount = roundWithPolicy(requiredQuantity / packageQuantity, 'whole_package_up');
    const purchaseQuantity = packageCount * packageQuantity;
    if (!Number.isFinite(purchaseQuantity) || purchaseQuantity < requiredQuantity) {
        throw new RangeError('Package optimization exceeded the supported numeric range.');
    }

    return {
        requiredQuantity,
        packageQuantity,
        packageCount,
        purchaseQuantity,
        surplusQuantity: purchaseQuantity - requiredQuantity,
    };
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
