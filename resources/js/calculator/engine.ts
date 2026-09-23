import type { CalculationResult, UnitSystem, VersionRef } from './contracts.ts';
import type { CalculatorDefinition } from './definition.ts';
import { formulaContractFor, type FormulaPlugin } from './plugin.ts';
import type { CalculatorResultViewModel } from './result-view-model.ts';
import { renderCalculationResult } from './result-view-model.ts';
import type { DefinitionRegistry, FormulaRegistry } from './registry.ts';
import type { RawCalculatorInput } from './validation.ts';
import { normalizeCalculatorInput } from './validation.ts';

export type CalculatorExecution = Readonly<{
    result: CalculationResult;
    viewModel: CalculatorResultViewModel;
}>;

export class FormulaContractError extends Error {}

function refsMatch(actual: readonly VersionRef[], expected: readonly VersionRef[]): boolean {
    const identities = (refs: readonly VersionRef[]) => refs.map((ref) => `${ref.key}@${ref.version}`).sort();
    return identities(actual).join('|') === identities(expected).join('|');
}

function refsAreDeclared(actual: readonly VersionRef[], declared: readonly VersionRef[]): boolean {
    const declaredIdentities = new Set(declared.map((ref) => `${ref.key}@${ref.version}`));
    const actualIdentities = actual.map((ref) => `${ref.key}@${ref.version}`);
    return (
        new Set(actualIdentities).size === actualIdentities.length &&
        actualIdentities.every((ref) => declaredIdentities.has(ref))
    );
}

function assertFormulaResult(definition: CalculatorDefinition, plugin: FormulaPlugin, result: CalculationResult): void {
    if (
        result.calculatorKey !== definition.key ||
        result.formula.key !== plugin.key ||
        result.formula.version !== plugin.version ||
        result.provenance.formula.key !== plugin.key ||
        result.provenance.formula.version !== plugin.version
    ) {
        throw new FormulaContractError(
            'Formula result provenance does not match its registered calculator and version.',
        );
    }
    if (
        !refsAreDeclared(result.provenance.rules, definition.rules) ||
        !refsMatch(result.provenance.materials, definition.materials)
    ) {
        throw new FormulaContractError(
            'Formula result rule provenance is undeclared or material provenance does not match the definition.',
        );
    }
    if (result.ok && result.errors.length > 0) {
        throw new FormulaContractError('A successful formula result cannot contain field errors.');
    }

    const metricKeys = result.metrics.map((metric) => metric.key);
    if (new Set(metricKeys).size !== metricKeys.length) {
        throw new FormulaContractError('Formula result metric keys must be unique.');
    }
    if (result.ok) {
        const contract = formulaContractFor(plugin, definition.key);
        const requiredMetrics = new Set(contract.outputMetricKeys);
        const allowedMetrics = new Set([...contract.outputMetricKeys, ...(contract.optionalOutputMetricKeys ?? [])]);
        if (
            contract.outputMetricKeys.some((key) => !metricKeys.includes(key)) ||
            metricKeys.some((key) => !allowedMetrics.has(key)) ||
            requiredMetrics.size !== contract.outputMetricKeys.length
        ) {
            throw new FormulaContractError('Formula result metrics do not match the registered output contract.');
        }
    }
    if (result.metrics.some((metric) => !Number.isFinite(metric.value))) {
        throw new FormulaContractError('Formula result metrics must contain finite numeric values.');
    }
    if (
        result.metrics.some(
            (metric) =>
                (metric.unit === 'currency_minor' && !metric.currency) ||
                (metric.currency !== undefined && !/^[A-Z]{3}$/.test(metric.currency)),
        )
    ) {
        throw new FormulaContractError('Currency metrics require a valid three-letter currency code.');
    }
    if (result.ok && definition.renderer.visualizationRendererKey !== result.visualization?.rendererKey) {
        throw new FormulaContractError('Formula visualization output does not match the registered renderer.');
    }

    for (const item of result.shoppingList) {
        if (
            !Number.isFinite(item.requiredQuantity) ||
            !Number.isFinite(item.purchaseQuantity) ||
            item.requiredQuantity < 0 ||
            item.purchaseQuantity < item.requiredQuantity
        ) {
            throw new FormulaContractError(
                'Shopping-list purchase quantity must be finite and cannot be below required quantity.',
            );
        }
        if (
            item.estimatedCost &&
            (!Number.isSafeInteger(item.estimatedCost.minorUnits) || item.estimatedCost.minorUnits < 0)
        ) {
            throw new FormulaContractError('Estimated costs must use non-negative safe integer minor units.');
        }
    }
}

export class CalculatorEngine {
    readonly #definitions: DefinitionRegistry;
    readonly #formulas: FormulaRegistry;

    public constructor(definitions: DefinitionRegistry, formulas: FormulaRegistry) {
        this.#definitions = definitions;
        this.#formulas = formulas;
    }

    public calculate(calculatorKey: string, rawInput: RawCalculatorInput, unitSystem: UnitSystem): CalculatorExecution {
        const definition = this.#definitions.get(calculatorKey);
        const plugin = this.#formulas.get(definition.formula.key, definition.formula.version);
        const normalized = normalizeCalculatorInput(definition, rawInput, unitSystem);

        let result: CalculationResult;
        if (!normalized.ok) {
            result = {
                ok: false,
                calculatorKey: definition.key,
                formula: definition.formula,
                unitSystem,
                metrics: [],
                shoppingList: [],
                steps: [],
                assumptions: [],
                warnings: [],
                errors: normalized.errors,
                provenance: {
                    formula: definition.formula,
                    rules: [],
                    materials: definition.materials,
                },
            };
        } else {
            result = plugin.calculate(normalized.value, {
                calculatorKey: definition.key,
                unitSystem,
            });
            assertFormulaResult(definition, plugin, result);
        }

        return {
            result,
            viewModel: renderCalculationResult(definition, result, unitSystem),
        };
    }
}
