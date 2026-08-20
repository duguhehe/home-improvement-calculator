import type { UnitSystem } from '../../../resources/js/calculator/contracts.ts';

export type GoldenMetricExpectation = Readonly<{
    key: string;
    siValue: number;
    displayValue?: string;
    displayUnit?: string;
    tolerance?: number;
}>;

export type GoldenFixture = Readonly<{
    id: string;
    calculatorKey: string;
    definitionVersion: string;
    formula: Readonly<{ key: string; version: string }>;
    unitSystem: UnitSystem;
    input: Readonly<Record<string, unknown>>;
    expectedMetrics: readonly GoldenMetricExpectation[];
    expectedShoppingList?: readonly Readonly<{
        key: string;
        requiredQuantity: number;
        purchaseQuantity: number;
        packageCount: number;
        estimatedCostMinor?: number;
        currency?: string;
        tolerance?: number;
    }>[];
}>;
