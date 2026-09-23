import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { buildCalculatorManifest } from '../../resources/js/calculator/manifest.ts';

describe('code-owned calculator manifest', () => {
    it('is deterministic, sorted, and matches the committed bridge artifact', async () => {
        const first = buildCalculatorManifest();
        const second = buildCalculatorManifest();
        const committed = JSON.parse(await readFile('resources/data/calculator-manifest.json', 'utf8')) as unknown;

        expect(second).toEqual(first);
        expect(committed).toEqual(first);
        expect(first.schemaVersion).toBe('1.4.0');
        expect(
            first.definitions.every(
                (definition) => 'identifier' in definition.formula && !('key' in definition.formula),
            ),
        ).toBe(true);
        expect(first.formulas.every((formula) => 'identifier' in formula && !('key' in formula))).toBe(true);
        expect(first.definitions.map((definition) => definition.key)).toEqual(
            [...first.definitions.map((definition) => definition.key)].sort(),
        );
        expect(first.rules.map((rule) => `${rule.key}@${rule.version}`)).toEqual(
            [...first.rules.map((rule) => `${rule.key}@${rule.version}`)].sort(),
        );
        expect(first.digest).toMatch(/^[a-f0-9]{64}$/);
        expect(first.sourceFiles.length).toBeGreaterThan(40);
        expect(first.sourceFiles).toEqual(
            [...first.sourceFiles].sort((left, right) =>
                left.path < right.path ? -1 : left.path > right.path ? 1 : 0,
            ),
        );
        expect(
            first.sourceFiles.every(
                (file) => file.path.startsWith('resources/js/calculator/') && /^[a-f0-9]{64}$/.test(file.sha256),
            ),
        ).toBe(true);
    });
});
