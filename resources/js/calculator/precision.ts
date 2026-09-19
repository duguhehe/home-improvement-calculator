import type { PrecisionPolicyKey } from './contracts.ts';

export type PrecisionPolicy = Readonly<{
    mode: 'nearest' | 'up';
    increment: number;
    maximumFractionDigits: number;
}>;

export const PRECISION_POLICIES: Readonly<Record<PrecisionPolicyKey, PrecisionPolicy>> = {
    whole_item_up: { mode: 'up', increment: 1, maximumFractionDigits: 0 },
    whole_package_up: { mode: 'up', increment: 1, maximumFractionDigits: 0 },
    length_practical: { mode: 'nearest', increment: 0.001, maximumFractionDigits: 3 },
    area_practical: { mode: 'nearest', increment: 0.01, maximumFractionDigits: 2 },
    volume_practical: { mode: 'nearest', increment: 0.001, maximumFractionDigits: 3 },
    currency_minor_unit: { mode: 'nearest', increment: 1, maximumFractionDigits: 0 },
    spacing_layout: { mode: 'nearest', increment: 0.001, maximumFractionDigits: 3 },
    ratio_practical: { mode: 'nearest', increment: 0.001, maximumFractionDigits: 3 },
    percent_practical: { mode: 'nearest', increment: 0.1, maximumFractionDigits: 1 },
};

export function roundWithPolicy(value: number, policyKey: PrecisionPolicyKey): number {
    if (!Number.isFinite(value)) {
        throw new RangeError('Rounding requires a finite numeric value.');
    }
    const policy = PRECISION_POLICIES[policyKey];
    const scaled = value / policy.increment;
    const rounded =
        policy.mode === 'up'
            ? Math.ceil(scaled)
            : Math.sign(scaled) * Math.round(Math.abs(scaled) + Number.EPSILON * Math.max(1, Math.abs(scaled)));
    const result = rounded * policy.increment;

    return Object.is(result, -0) ? 0 : Number(result.toFixed(policy.maximumFractionDigits));
}

export function formatWithPolicy(value: number, policyKey: PrecisionPolicyKey): string {
    const policy = PRECISION_POLICIES[policyKey];
    return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: policy.maximumFractionDigits,
        useGrouping: false,
    }).format(roundWithPolicy(value, policyKey));
}
