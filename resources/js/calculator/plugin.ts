import type { CalculationResult, NormalizedInput, UnitSystem } from './contracts.ts';

export type FormulaExecutionContext = Readonly<{
    calculatorKey: string;
    unitSystem: UnitSystem;
}>;

export type FormulaPlugin = Readonly<{
    key: string;
    version: string;
    sourceFile: string;
    inputKeys: readonly string[];
    outputMetricKeys: readonly string[];
    optionalOutputMetricKeys?: readonly string[];
    calculate: (input: NormalizedInput, context: FormulaExecutionContext) => CalculationResult;
}>;

export function formulaIdentity(plugin: Pick<FormulaPlugin, 'key' | 'version'>): string {
    return `${plugin.key}@${plugin.version}`;
}
