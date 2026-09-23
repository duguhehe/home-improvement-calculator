import { describe, expect, it } from 'vitest';

import { validateCalculatorCatalog } from '../../resources/js/calculator/catalog-validator.ts';
import { DefinitionRegistry, FormulaRegistry, RegistryError } from '../../resources/js/calculator/registry.ts';
import { STAGE1_DUMMY_DEFINITION } from '../../resources/js/calculator/definitions/stage1-dummy.ts';
import { STAGE1_DUMMY_FORMULA } from '../../resources/js/calculator/formulas/stage1-dummy.ts';

describe('calculator catalog integrity', () => {
    it('validates definitions, formulas, versions, fields, and golden fixtures', () => {
        expect(validateCalculatorCatalog()).toEqual({
            valid: true,
            definitions: 21,
            formulas: 5,
            rules: 8,
            fixtures: 79,
            issues: [],
        });
    });

    it('rejects duplicate and missing registrations', () => {
        const formulas = new FormulaRegistry();
        formulas.register(STAGE1_DUMMY_FORMULA);
        expect(() => formulas.register(STAGE1_DUMMY_FORMULA)).toThrow(RegistryError);
        expect(() => formulas.get('missing', '1.0.0')).toThrow(RegistryError);

        const definitions = new DefinitionRegistry();
        definitions.register(STAGE1_DUMMY_DEFINITION);
        expect(() => definitions.register(STAGE1_DUMMY_DEFINITION)).toThrow(RegistryError);
        expect(() => definitions.get('missing')).toThrow(RegistryError);
    });
});
