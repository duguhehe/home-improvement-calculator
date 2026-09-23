import type { CalculationResult, NormalizedInput, UnitSystem } from './contracts.ts';

export type FormulaExecutionContext = Readonly<{
    calculatorKey: string;
    unitSystem: UnitSystem;
}>;

export type FormulaBindingContract = Readonly<{
    inputKeys: readonly string[];
    outputMetricKeys: readonly string[];
    optionalOutputMetricKeys?: readonly string[];
}>;

export type FormulaPlugin = Readonly<{
    key: string;
    version: string;
    sourceFile: string;
    inputKeys: readonly string[];
    outputMetricKeys: readonly string[];
    optionalOutputMetricKeys?: readonly string[];
    bindings?: Readonly<Record<string, FormulaBindingContract>>;
    calculate: (input: NormalizedInput, context: FormulaExecutionContext) => CalculationResult;
}>;

export function formulaContractFor(plugin: FormulaPlugin, calculatorKey: string): FormulaBindingContract {
    return (
        plugin.bindings?.[calculatorKey] ?? {
            inputKeys: plugin.inputKeys,
            outputMetricKeys: plugin.outputMetricKeys,
            optionalOutputMetricKeys: plugin.optionalOutputMetricKeys,
        }
    );
}

export function formulaIdentity(plugin: Pick<FormulaPlugin, 'key' | 'version'>): string {
    return `${plugin.key}@${plugin.version}`;
}
