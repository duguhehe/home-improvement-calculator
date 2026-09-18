import type {
    CalculationResult,
    CalculationWarning,
    FieldError,
    RuleProvenance,
    ShoppingListItem,
    UnitSystem,
    VisualizationObject,
} from './contracts.ts';
import type { CalculatorDefinition } from './definition.ts';
import { formatWithPolicy } from './precision.ts';
import { formatMoney } from './purchasing.ts';
import { convertUnit, getUnitDefinition } from './units.ts';

export type MetricViewModel = Readonly<{
    key: string;
    label: string;
    value: string;
    unit: string;
}>;

export type ResultSectionViewModel = Readonly<{
    key: string;
    title: string;
    metrics: readonly MetricViewModel[];
}>;

export type CalculatorResultViewModel = Readonly<{
    ok: boolean;
    statusMessage: string;
    sections: readonly ResultSectionViewModel[];
    shoppingList: readonly ShoppingListItem[];
    steps: readonly string[];
    assumptions: readonly string[];
    warnings: readonly CalculationWarning[];
    errors: readonly FieldError[];
    provenanceLabel: string;
    ruleProvenance: readonly RuleProvenance[];
    visualization?: Readonly<{
        rendererKey: string;
        data: VisualizationObject;
    }>;
}>;

export function renderCalculationResult(
    definition: CalculatorDefinition,
    result: CalculationResult,
    unitSystem: UnitSystem,
): CalculatorResultViewModel {
    const metrics = new Map(
        result.metrics.map((metric) => {
            if (metric.unit === 'currency_minor' && metric.currency) {
                return [
                    metric.key,
                    {
                        key: metric.key,
                        label: metric.label,
                        value: formatMoney({ currency: metric.currency, minorUnits: metric.value }),
                        unit: '',
                    },
                ] as const;
            }
            const displayUnit = metric.displayUnits?.[unitSystem] ?? metric.unit;
            const displayValue = convertUnit(metric.value, metric.unit, displayUnit);
            return [
                metric.key,
                {
                    key: metric.key,
                    label: metric.label,
                    value: formatWithPolicy(displayValue, metric.precision),
                    unit: getUnitDefinition(displayUnit).symbol,
                },
            ] as const;
        }),
    );

    const sections = definition.renderer.sections
        .map((section) => ({
            key: section.key,
            title: section.title,
            metrics: section.metricKeys.flatMap((key) => {
                const metric = metrics.get(key);
                return metric ? [metric] : [];
            }),
        }))
        .filter((section) => section.metrics.length > 0);

    return {
        ok: result.ok,
        statusMessage: result.ok ? 'Estimate ready.' : 'Check the highlighted fields.',
        sections,
        shoppingList: result.shoppingList,
        steps: result.steps,
        assumptions: result.assumptions,
        warnings: result.warnings,
        errors: result.errors,
        provenanceLabel: `${result.formula.key} v${result.formula.version}`,
        ruleProvenance: result.provenance.rules,
        ...(result.visualization ? { visualization: result.visualization } : {}),
    };
}
