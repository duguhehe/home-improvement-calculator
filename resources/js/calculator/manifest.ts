import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { CALCULATOR_DEFINITIONS, FORMULA_PLUGINS } from './catalog.ts';
import { DRYWALL_FASTENING_RULE_SEEDS, validateDrywallFasteningRule } from './rules/drywall-fastening.ts';
import { PAVER_LAYER_RULE_SEEDS, validatePaverLayerRule } from './rules/paver-layers.ts';

export const CALCULATOR_MANIFEST_SCHEMA_VERSION = '1.3.0';

type ManifestRule = Readonly<{
    key: string;
    version: string;
    schemaVersion: string;
    sourceId: string;
    data: Readonly<Record<string, unknown>>;
}>;

function validatedRules(): readonly ManifestRule[] {
    const rules: ManifestRule[] = [];
    for (const raw of DRYWALL_FASTENING_RULE_SEEDS) {
        const validated = validateDrywallFasteningRule(raw);
        if (!validated.ok) throw new Error(validated.errors.join(' '));
        rules.push({
            key: validated.value.key,
            version: validated.value.version,
            schemaVersion: validated.value.schemaVersion,
            sourceId: validated.value.source.identifier,
            data: validated.value,
        });
    }
    for (const raw of PAVER_LAYER_RULE_SEEDS) {
        const validated = validatePaverLayerRule(raw);
        if (!validated.ok) throw new Error(validated.errors.join(' '));
        rules.push({
            key: validated.value.key,
            version: validated.value.version,
            schemaVersion: validated.value.schemaVersion,
            sourceId: validated.value.source.identifier,
            data: validated.value,
        });
    }
    return rules.sort((left, right) => `${left.key}@${left.version}`.localeCompare(`${right.key}@${right.version}`));
}

function sourceFiles() {
    const root = resolve(process.cwd(), 'resources/js/calculator');
    const files: Array<{ path: string; sha256: string }> = [];
    const visit = (directory: string): void => {
        for (const entry of readdirSync(directory, { withFileTypes: true })) {
            const fullPath = join(directory, entry.name);
            if (entry.isDirectory()) {
                visit(fullPath);
            } else if (entry.isFile() && entry.name.endsWith('.ts')) {
                files.push({
                    path: relative(process.cwd(), fullPath).replaceAll('\\', '/'),
                    sha256: createHash('sha256').update(readFileSync(fullPath)).digest('hex'),
                });
            }
        }
    };
    visit(root);
    return files.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
}

export function buildCalculatorManifest() {
    const rules = validatedRules();
    const payload = {
        schemaVersion: CALCULATOR_MANIFEST_SCHEMA_VERSION,
        definitions: CALCULATOR_DEFINITIONS.map((definition) => ({
            key: definition.key,
            version: definition.version,
            route: definition.route,
            visibility: definition.visibility,
            inputFields: definition.fields.map((field) => field.key).sort(),
            formula: { identifier: definition.formula.key, version: definition.formula.version },
            declaredRules: definition.rules.map((reference) => ({
                key: reference.key,
                version: reference.version,
                sourceId: reference.sourceId ?? null,
            })),
            requiredRules: definition.rules
                .filter((reference) =>
                    rules.some((rule) => rule.key === reference.key && rule.version === reference.version),
                )
                .map((reference) => ({
                    key: reference.key,
                    version: reference.version,
                    sourceId: reference.sourceId ?? null,
                })),
        })).sort((left, right) => left.key.localeCompare(right.key)),
        formulas: FORMULA_PLUGINS.map((formula) => ({
            identifier: formula.key,
            version: formula.version,
            sourceFile: formula.sourceFile,
        })).sort((left, right) =>
            `${left.identifier}@${left.version}`.localeCompare(`${right.identifier}@${right.version}`),
        ),
        rules,
        sourceFiles: sourceFiles(),
    };
    const digest = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    return { ...payload, digest } as const;
}
