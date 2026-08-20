import { CALCULATOR_DEFINITIONS, FORMULA_PLUGINS } from './catalog.ts';
import { createCalculatorEngine } from './create-engine.ts';
import { formulaIdentity } from './plugin.ts';
import { getUnitDefinition } from './units.ts';
import { STAGE1_DUMMY_GOLDEN_FIXTURES } from '../../../tests-ts/fixtures/golden/stage1-dummy.ts';

export type ValidationIssue = Readonly<{
    code: string;
    location: string;
    message: string;
}>;

export type CatalogValidationReport = Readonly<{
    valid: boolean;
    definitions: number;
    formulas: number;
    fixtures: number;
    issues: readonly ValidationIssue[];
}>;

const STABLE_KEY = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/;

function duplicateValues(values: readonly string[]): readonly string[] {
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    for (const value of values) {
        if (seen.has(value)) {
            duplicates.add(value);
        }
        seen.add(value);
    }
    return [...duplicates];
}

function issue(code: string, location: string, message: string): ValidationIssue {
    return { code, location, message };
}

export function validateCalculatorCatalog(): CatalogValidationReport {
    const issues: ValidationIssue[] = [];
    const formulaIdentities = FORMULA_PLUGINS.map(formulaIdentity);

    for (const duplicate of duplicateValues(formulaIdentities)) {
        issues.push(issue('duplicate_formula', duplicate, `Formula ${duplicate} is registered more than once.`));
    }
    for (const plugin of FORMULA_PLUGINS) {
        const location = formulaIdentity(plugin);
        if (!STABLE_KEY.test(plugin.key)) {
            issues.push(issue('invalid_key', location, 'Formula keys must use stable snake_case identifiers.'));
        }
        if (!SEMVER.test(plugin.version)) {
            issues.push(issue('invalid_version', location, 'Formula versions must use semantic versioning.'));
        }
        if (!/^resources\/js\/calculator\/formulas\/[a-z0-9-]+\.ts$/.test(plugin.sourceFile)) {
            issues.push(
                issue(
                    'invalid_source_file',
                    location,
                    'Formula source files must use a repository-relative formula path.',
                ),
            );
        }
        if (duplicateValues(plugin.inputKeys).length > 0 || duplicateValues(plugin.outputMetricKeys).length > 0) {
            issues.push(issue('duplicate_contract_key', location, 'Formula input and output keys must be unique.'));
        }
        if (
            plugin.inputKeys.length === 0 ||
            plugin.outputMetricKeys.length === 0 ||
            [...plugin.inputKeys, ...plugin.outputMetricKeys].some((key) => !STABLE_KEY.test(key))
        ) {
            issues.push(
                issue(
                    'invalid_contract_key',
                    location,
                    'Formula input and output contracts require stable non-empty keys.',
                ),
            );
        }
    }

    for (const duplicate of duplicateValues(CALCULATOR_DEFINITIONS.map((definition) => definition.key))) {
        issues.push(issue('duplicate_definition', duplicate, `Definition ${duplicate} is registered more than once.`));
    }
    for (const duplicate of duplicateValues(CALCULATOR_DEFINITIONS.map((definition) => definition.route))) {
        issues.push(issue('duplicate_route', duplicate, `Calculator route ${duplicate} is registered more than once.`));
    }

    for (const definition of CALCULATOR_DEFINITIONS) {
        const location = `${definition.key}@${definition.version}`;
        if (!STABLE_KEY.test(definition.key)) {
            issues.push(issue('invalid_key', location, 'Definition keys must use stable snake_case identifiers.'));
        }
        if (!SEMVER.test(definition.version)) {
            issues.push(issue('invalid_version', location, 'Definition versions must use semantic versioning.'));
        }
        if (!definition.route.startsWith('/')) {
            issues.push(issue('invalid_route', location, 'Calculator routes must be absolute application paths.'));
        }
        if (definition.title.trim() === '' || definition.description.trim() === '' || definition.fields.length === 0) {
            issues.push(
                issue(
                    'incomplete_definition',
                    location,
                    'Definitions require a title, description, and at least one field.',
                ),
            );
        }
        if (!definition.unitSystems.includes(definition.defaultUnitSystem)) {
            issues.push(issue('invalid_default_unit_system', location, 'The default unit system must be supported.'));
        }
        const provenanceRefs = [...definition.rules, ...definition.materials];
        if (
            provenanceRefs.some((ref) => !STABLE_KEY.test(ref.key) || !SEMVER.test(ref.version)) ||
            duplicateValues(provenanceRefs.map((ref) => `${ref.key}@${ref.version}`)).length > 0
        ) {
            issues.push(
                issue(
                    'invalid_provenance_ref',
                    location,
                    'Rule and material references require unique stable keys and semantic versions.',
                ),
            );
        }

        const plugin = FORMULA_PLUGINS.find(
            (candidate) => candidate.key === definition.formula.key && candidate.version === definition.formula.version,
        );
        if (!plugin) {
            issues.push(
                issue(
                    'missing_formula',
                    location,
                    `Formula ${definition.formula.key}@${definition.formula.version} is not registered.`,
                ),
            );
            continue;
        }

        const fieldKeys = definition.fields.map((field) => field.key);
        for (const duplicate of duplicateValues(fieldKeys)) {
            issues.push(issue('duplicate_field', location, `Field ${duplicate} is declared more than once.`));
        }
        if ([...fieldKeys].sort().join('|') !== [...plugin.inputKeys].sort().join('|')) {
            issues.push(issue('input_contract_mismatch', location, 'Definition fields must match formula input keys.'));
        }

        for (const field of definition.fields) {
            if (!STABLE_KEY.test(field.key) || field.label.trim() === '' || field.description.trim() === '') {
                issues.push(
                    issue(
                        'incomplete_field',
                        `${location}.${field.key}`,
                        'Fields require a stable key, label, and description.',
                    ),
                );
            }
            if (field.kind === 'measurement') {
                if (
                    !Number.isFinite(field.safeRangeSi.min) ||
                    !Number.isFinite(field.safeRangeSi.max) ||
                    field.safeRangeSi.min > field.safeRangeSi.max
                ) {
                    issues.push(
                        issue(
                            'invalid_safe_range',
                            `${location}.${field.key}`,
                            'Safe SI ranges must be finite and ordered.',
                        ),
                    );
                }
                for (const system of definition.unitSystems) {
                    const units = field.units[system];
                    if (units.length === 0 || !units.includes(field.defaultUnit[system])) {
                        issues.push(
                            issue(
                                'invalid_field_units',
                                `${location}.${field.key}`,
                                'Each unit system needs a valid default unit.',
                            ),
                        );
                    }
                    if (units.some((unit) => getUnitDefinition(unit).category !== field.quantity)) {
                        issues.push(
                            issue(
                                'unit_category_mismatch',
                                `${location}.${field.key}`,
                                'Field units must match the declared physical quantity.',
                            ),
                        );
                    }
                }
            } else if (field.kind === 'select') {
                const optionValues = field.options.map((option) => option.value);
                if (
                    field.options.length === 0 ||
                    duplicateValues(optionValues).length > 0 ||
                    field.options.some((option) => option.value.trim() === '' || option.label.trim() === '')
                ) {
                    issues.push(
                        issue(
                            'invalid_select_options',
                            `${location}.${field.key}`,
                            'Select fields require unique, non-empty values and labels.',
                        ),
                    );
                }
            } else if (field.kind !== 'boolean') {
                if (
                    !Number.isFinite(field.safeRange.min) ||
                    !Number.isFinite(field.safeRange.max) ||
                    field.safeRange.min > field.safeRange.max
                ) {
                    issues.push(
                        issue(
                            'invalid_safe_range',
                            `${location}.${field.key}`,
                            'Safe ranges must be finite and ordered.',
                        ),
                    );
                }
            }
        }

        const renderedMetricKeys = definition.renderer.sections.flatMap((section) => section.metricKeys);
        if (
            definition.renderer.sections.length === 0 ||
            duplicateValues(definition.renderer.sections.map((section) => section.key)).length > 0 ||
            definition.renderer.sections.some(
                (section) =>
                    !STABLE_KEY.test(section.key) ||
                    section.title.trim() === '' ||
                    section.metricKeys.length === 0 ||
                    duplicateValues(section.metricKeys).length > 0,
            )
        ) {
            issues.push(
                issue(
                    'invalid_renderer_sections',
                    location,
                    'Renderer sections require unique stable keys, titles, and unique metric bindings.',
                ),
            );
        }
        for (const metricKey of renderedMetricKeys) {
            if (!plugin.outputMetricKeys.includes(metricKey)) {
                issues.push(
                    issue(
                        'unknown_renderer_metric',
                        location,
                        `Renderer metric ${metricKey} is not produced by the formula.`,
                    ),
                );
            }
        }
    }

    for (const plugin of FORMULA_PLUGINS) {
        if (
            !CALCULATOR_DEFINITIONS.some(
                (definition) => definition.formula.key === plugin.key && definition.formula.version === plugin.version,
            )
        ) {
            issues.push(
                issue(
                    'unbound_formula',
                    formulaIdentity(plugin),
                    'Every registered formula version must be bound to a calculator definition.',
                ),
            );
        }
    }

    for (const duplicate of duplicateValues(STAGE1_DUMMY_GOLDEN_FIXTURES.map((fixture) => fixture.key))) {
        issues.push(issue('duplicate_fixture', duplicate, `Golden fixture ${duplicate} is registered more than once.`));
    }

    const engine = createCalculatorEngine();
    for (const fixture of STAGE1_DUMMY_GOLDEN_FIXTURES) {
        const definition = CALCULATOR_DEFINITIONS.find((candidate) => candidate.key === fixture.calculatorKey);
        if (!definition) {
            issues.push(
                issue('fixture_definition_missing', fixture.key, 'Golden fixture references an unknown definition.'),
            );
            continue;
        }
        if (definition.version !== fixture.definitionVersion) {
            issues.push(
                issue('fixture_definition_version', fixture.key, 'Golden fixture definition version is stale.'),
            );
        }
        if (definition.formula.key !== fixture.formula.key || definition.formula.version !== fixture.formula.version) {
            issues.push(issue('fixture_formula_version', fixture.key, 'Golden fixture formula version is stale.'));
        }

        const execution = engine.calculate(fixture.calculatorKey, fixture.input, fixture.unitSystem);
        const metric = execution.result.metrics.find((candidate) => candidate.key === fixture.expected.metricKey);
        const viewMetric = execution.viewModel.sections
            .flatMap((section) => section.metrics)
            .find((candidate) => candidate.key === fixture.expected.metricKey);
        if (
            !execution.result.ok ||
            !metric ||
            Math.abs(metric.value - fixture.expected.siValue) > 1e-12 ||
            viewMetric?.value !== fixture.expected.displayValue ||
            viewMetric.unit !== fixture.expected.displayUnit
        ) {
            issues.push(
                issue(
                    'golden_fixture_mismatch',
                    fixture.key,
                    'Golden fixture output does not match the calculator pipeline.',
                ),
            );
        }
    }

    for (const definition of CALCULATOR_DEFINITIONS) {
        if (!STAGE1_DUMMY_GOLDEN_FIXTURES.some((fixture) => fixture.calculatorKey === definition.key)) {
            issues.push(
                issue('fixture_missing', definition.key, 'Every calculator definition requires a golden fixture.'),
            );
        }
    }

    return {
        valid: issues.length === 0,
        definitions: CALCULATOR_DEFINITIONS.length,
        formulas: FORMULA_PLUGINS.length,
        fixtures: STAGE1_DUMMY_GOLDEN_FIXTURES.length,
        issues,
    };
}
