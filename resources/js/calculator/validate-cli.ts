import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { format, resolveConfig } from 'prettier';

import { FORMULA_PLUGINS } from './catalog.ts';
import { validateCalculatorCatalog } from './catalog-validator.ts';
import { buildCalculatorManifest } from './manifest.ts';

const report = validateCalculatorCatalog();
const forbiddenFormulaApi =
    /\b(?:document|window|HTMLElement|Element|DOMParser|querySelector|innerHTML|fetch|XMLHttpRequest|WebSocket|navigator|localStorage|sessionStorage|Alpine|eval)\b|new\s+Function\s*\(/;

const issues = [...report.issues];
const manifestPath = resolve(process.cwd(), 'resources/data/calculator-manifest.json');
const expectedManifest = buildCalculatorManifest();
const writeManifest = process.argv.includes('--write-manifest');

if (writeManifest) {
    const formatted = await format(JSON.stringify(expectedManifest), {
        ...(await resolveConfig(manifestPath)),
        filepath: manifestPath,
    });
    await writeFile(manifestPath, formatted, 'utf8');
}

try {
    const actualManifest = JSON.parse(await readFile(manifestPath, 'utf8')) as unknown;
    if (JSON.stringify(actualManifest) !== JSON.stringify(expectedManifest)) {
        issues.push({
            code: 'calculator_manifest_stale',
            location: 'resources/data/calculator-manifest.json',
            message: 'The code-owned calculator manifest is stale. Run npm run calculators:manifest.',
        });
    }
} catch {
    issues.push({
        code: 'calculator_manifest_missing',
        location: 'resources/data/calculator-manifest.json',
        message: 'The code-owned calculator manifest is missing or unreadable.',
    });
}
for (const plugin of FORMULA_PLUGINS) {
    try {
        const formulaSource = await readFile(resolve(process.cwd(), plugin.sourceFile), 'utf8');
        if (forbiddenFormulaApi.test(formulaSource)) {
            issues.push({
                code: 'forbidden_formula_api',
                location: plugin.sourceFile,
                message: 'Formula source must not access DOM, HTML, network, storage, eval, or dynamic functions.',
            });
        }
    } catch {
        issues.push({
            code: 'formula_source_missing',
            location: plugin.sourceFile,
            message: 'The registered formula source file cannot be read.',
        });
    }
}

const finalReport = { ...report, valid: issues.length === 0, issues };
const asJson = process.argv.includes('--json');

if (asJson) {
    process.stdout.write(`${JSON.stringify(finalReport)}\n`);
} else if (finalReport.valid) {
    const plural = (count: number, singular: string): string => `${count} ${singular}${count === 1 ? '' : 's'}`;
    process.stdout.write(
        `Calculator catalog valid: ${plural(finalReport.definitions, 'definition')}, ${plural(finalReport.formulas, 'formula')}, ${plural(finalReport.rules, 'rule')}, ${plural(finalReport.fixtures, 'fixture')}.\n`,
    );
} else {
    for (const validationIssue of finalReport.issues) {
        process.stderr.write(`${validationIssue.code} [${validationIssue.location}]: ${validationIssue.message}\n`);
    }
}

process.exitCode = finalReport.valid ? 0 : 1;
