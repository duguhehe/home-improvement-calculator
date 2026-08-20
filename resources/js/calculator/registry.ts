import type { CalculatorDefinition } from './definition.ts';
import type { FormulaPlugin } from './plugin.ts';
import { formulaIdentity } from './plugin.ts';

export class RegistryError extends Error {}

export class FormulaRegistry {
    readonly #plugins = new Map<string, FormulaPlugin>();

    public register(plugin: FormulaPlugin): void {
        const identity = formulaIdentity(plugin);
        if (this.#plugins.has(identity)) {
            throw new RegistryError(`Formula ${identity} is already registered.`);
        }
        this.#plugins.set(identity, plugin);
    }

    public get(key: string, version: string): FormulaPlugin {
        const identity = `${key}@${version}`;
        const plugin = this.#plugins.get(identity);
        if (!plugin) {
            throw new RegistryError(`Formula ${identity} is not registered.`);
        }
        return plugin;
    }

    public all(): readonly FormulaPlugin[] {
        return [...this.#plugins.values()];
    }
}

export class DefinitionRegistry {
    readonly #definitions = new Map<string, CalculatorDefinition>();

    public register(definition: CalculatorDefinition): void {
        if (this.#definitions.has(definition.key)) {
            throw new RegistryError(`Calculator definition ${definition.key} is already registered.`);
        }
        this.#definitions.set(definition.key, definition);
    }

    public get(key: string): CalculatorDefinition {
        const definition = this.#definitions.get(key);
        if (!definition) {
            throw new RegistryError(`Calculator definition ${key} is not registered.`);
        }
        return definition;
    }

    public all(): readonly CalculatorDefinition[] {
        return [...this.#definitions.values()];
    }
}
