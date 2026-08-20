import { CALCULATOR_DEFINITIONS, FORMULA_PLUGINS } from './catalog.ts';
import { CalculatorEngine } from './engine.ts';
import { DefinitionRegistry, FormulaRegistry } from './registry.ts';

export function createCalculatorEngine(): CalculatorEngine {
    const definitions = new DefinitionRegistry();
    const formulas = new FormulaRegistry();

    for (const definition of CALCULATOR_DEFINITIONS) {
        definitions.register(definition);
    }
    for (const plugin of FORMULA_PLUGINS) {
        formulas.register(plugin);
    }

    return new CalculatorEngine(definitions, formulas);
}
