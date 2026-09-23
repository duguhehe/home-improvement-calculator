import { CALCULATOR_DEFINITIONS, FORMULA_PLUGINS } from './catalog.ts';
import { createCalculatorEngine } from './create-engine.ts';
import { formulaContractFor, formulaIdentity } from './plugin.ts';
import { getUnitDefinition } from './units.ts';
import {
    DRYWALL_FASTENING_RULE_SEEDS,
    DRYWALL_RULE_REFERENCES,
    validateDrywallFasteningRule,
} from './rules/drywall-fastening.ts';
import { PAVER_LAYER_RULE_REFERENCES, PAVER_LAYER_RULE_SEEDS, validatePaverLayerRule } from './rules/paver-layers.ts';
import { ALL_GOLDEN_FIXTURES } from '../../../tests-ts/fixtures/golden/index.ts';

export type ValidationIssue = Readonly<{
    code: string;
    location: string;
    message: string;
}>;

export type CatalogValidationReport = Readonly<{
    valid: boolean;
    definitions: number;
    formulas: number;
    rules: number;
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
    const ruleReferences = [...DRYWALL_RULE_REFERENCES, ...PAVER_LAYER_RULE_REFERENCES];
    const ruleIdentities = ruleReferences.map((ref) => `${ref.key}@${ref.version}`);

    for (const duplicate of duplicateValues(ruleIdentities)) {
        issues.push(issue('duplicate_rule', duplicate, `Rule ${duplicate} is registered more than once.`));
    }
    for (const ref of ruleReferences) {
        if (!STABLE_KEY.test(ref.key) || !SEMVER.test(ref.version) || !ref.sourceId) {
            issues.push(
                issue(
                    'invalid_rule_ref',
                    `${ref.key}@${ref.version}`,
                    'Rule references require key, version, and source identifier.',
                ),
            );
        }
    }
    for (const seed of DRYWALL_FASTENING_RULE_SEEDS) {
        const validated = validateDrywallFasteningRule(seed);
        if (!validated.ok) {
            issues.push(issue('invalid_rule_schema', 'drywall_fastening', validated.errors.join(' ')));
            continue;
        }
        const identity = `${validated.value.key}@${validated.value.version}`;
        if (!ruleIdentities.includes(identity)) {
            issues.push(issue('unregistered_rule_seed', identity, 'Validated rule seed has no registered reference.'));
        }
    }
    for (const seed of PAVER_LAYER_RULE_SEEDS) {
        const validated = validatePaverLayerRule(seed);
        if (!validated.ok) {
            issues.push(issue('invalid_rule_schema', 'paver_layer', validated.errors.join(' ')));
            continue;
        }
        const identity = `${validated.value.key}@${validated.value.version}`;
        if (!ruleIdentities.includes(identity)) {
            issues.push(issue('unregistered_rule_seed', identity, 'Validated rule seed has no registered reference.'));
        }
    }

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
        const allOutputMetricKeys = [...plugin.outputMetricKeys, ...(plugin.optionalOutputMetricKeys ?? [])];
        if (duplicateValues(plugin.inputKeys).length > 0 || duplicateValues(allOutputMetricKeys).length > 0) {
            issues.push(issue('duplicate_contract_key', location, 'Formula input and output keys must be unique.'));
        }
        if (
            plugin.inputKeys.length === 0 ||
            plugin.outputMetricKeys.length === 0 ||
            [...plugin.inputKeys, ...allOutputMetricKeys].some((key) => !STABLE_KEY.test(key))
        ) {
            issues.push(
                issue(
                    'invalid_contract_key',
                    location,
                    'Formula input and output contracts require stable non-empty keys.',
                ),
            );
        }
        for (const [calculatorKey, contract] of Object.entries(plugin.bindings ?? {})) {
            const allBindingOutputs = [...contract.outputMetricKeys, ...(contract.optionalOutputMetricKeys ?? [])];
            if (
                !STABLE_KEY.test(calculatorKey) ||
                contract.inputKeys.length === 0 ||
                contract.outputMetricKeys.length === 0 ||
                duplicateValues(contract.inputKeys).length > 0 ||
                duplicateValues(allBindingOutputs).length > 0 ||
                [...contract.inputKeys, ...allBindingOutputs].some((key) => !STABLE_KEY.test(key))
            ) {
                issues.push(
                    issue(
                        'invalid_binding_contract',
                        `${location}.${calculatorKey}`,
                        'Formula bindings require unique stable input and output keys.',
                    ),
                );
            }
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
        for (const ref of definition.rules) {
            if (!ruleIdentities.includes(`${ref.key}@${ref.version}`)) {
                issues.push(issue('missing_rule', location, `Rule ${ref.key}@${ref.version} is not registered.`));
            }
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
        const formulaContract = formulaContractFor(plugin, definition.key);
        if ([...fieldKeys].sort().join('|') !== [...formulaContract.inputKeys].sort().join('|')) {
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
            if (
                field.kind === 'measurement' ||
                field.kind === 'segment_collection' ||
                field.kind === 'area_collection'
            ) {
                const safeRange = field.kind === 'measurement' ? field.safeRangeSi : field.safeLengthRangeSi;
                if (
                    !Number.isFinite(safeRange.min) ||
                    !Number.isFinite(safeRange.max) ||
                    safeRange.min > safeRange.max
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
                    const expectedCategory = field.kind === 'measurement' ? field.quantity : 'length';
                    if (units.some((unit) => getUnitDefinition(unit).category !== expectedCategory)) {
                        issues.push(
                            issue(
                                'unit_category_mismatch',
                                `${location}.${field.key}`,
                                'Field units must match the declared physical quantity.',
                            ),
                        );
                    }
                }
                if (
                    field.kind === 'segment_collection' &&
                    (!Number.isSafeInteger(field.minItems) ||
                        !Number.isSafeInteger(field.maxItems) ||
                        field.minItems < 1 ||
                        field.maxItems < field.minItems ||
                        !Number.isSafeInteger(field.maxReservedSpans) ||
                        field.maxReservedSpans < 0 ||
                        !Number.isSafeInteger(field.maxFixedPositions) ||
                        field.maxFixedPositions < 0)
                ) {
                    issues.push(
                        issue(
                            'invalid_segment_collection',
                            `${location}.${field.key}`,
                            'Segment collections require safe item and advanced-input limits.',
                        ),
                    );
                }
                if (
                    field.kind === 'area_collection' &&
                    (!Number.isSafeInteger(field.minItems) ||
                        !Number.isSafeInteger(field.maxItems) ||
                        field.minItems < 0 ||
                        field.maxItems < field.minItems)
                ) {
                    issues.push(
                        issue(
                            'invalid_area_collection',
                            `${location}.${field.key}`,
                            'Area collections require safe, ordered item limits.',
                        ),
                    );
                }
            } else if (field.kind === 'material_layer_collection') {
                if (
                    !Number.isSafeInteger(field.minItems) ||
                    !Number.isSafeInteger(field.maxItems) ||
                    field.minItems < 1 ||
                    field.maxItems < field.minItems ||
                    field.layerKeys.length !== field.maxItems ||
                    duplicateValues(field.layerKeys).length > 0 ||
                    field.layerKeys.some((key) => !STABLE_KEY.test(key))
                ) {
                    issues.push(
                        issue(
                            'invalid_layer_collection',
                            `${location}.${field.key}`,
                            'Layer collections require unique stable keys and safe item limits.',
                        ),
                    );
                }
                const ranges = [
                    field.safeDepthRangeSi,
                    field.safeMultiplierRange,
                    field.safeWasteRange,
                    field.safeDensityRangeSi,
                    field.safePackageVolumeRangeSi,
                    field.safePackageMassRangeSi,
                ];
                if (
                    ranges.some(
                        (range) => !Number.isFinite(range.min) || !Number.isFinite(range.max) || range.min > range.max,
                    )
                ) {
                    issues.push(
                        issue(
                            'invalid_safe_range',
                            `${location}.${field.key}`,
                            'Layer safe ranges must be finite and ordered.',
                        ),
                    );
                }
                const unitGroups = [
                    [field.depthUnits, field.defaultDepthUnit, 'length'],
                    [field.densityUnits, field.defaultDensityUnit, 'density'],
                    [field.volumeUnits, field.defaultVolumeUnit, 'volume'],
                    [field.massUnits, field.defaultMassUnit, 'mass'],
                ] as const;
                for (const [unitsBySystem, defaults, category] of unitGroups) {
                    for (const system of definition.unitSystems) {
                        const units = unitsBySystem[system];
                        if (
                            units.length === 0 ||
                            !units.includes(defaults[system]) ||
                            units.some((unit) => getUnitDefinition(unit).category !== category)
                        ) {
                            issues.push(
                                issue(
                                    'invalid_layer_units',
                                    `${location}.${field.key}`,
                                    'Each layer unit group requires a valid default and physical category.',
                                ),
                            );
                        }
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
            } else if (field.kind === 'boolean') {
                if (typeof field.defaultValue !== 'boolean') {
                    issues.push(
                        issue(
                            'invalid_boolean_default',
                            `${location}.${field.key}`,
                            'Boolean fields require an explicit default value.',
                        ),
                    );
                }
            } else if (field.kind === 'currency') {
                // Currency values are normalized and validated against the
                // registered three-letter currency-code contract at runtime.
            } else {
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

        if (
            duplicateValues(definition.analyticsEvents).length > 0 ||
            definition.analyticsEvents.some((event) => !STABLE_KEY.test(event))
        ) {
            issues.push(
                issue(
                    'invalid_analytics_allowlist',
                    location,
                    'Analytics event allowlists require unique stable event names.',
                ),
            );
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
            if (
                ![...formulaContract.outputMetricKeys, ...(formulaContract.optionalOutputMetricKeys ?? [])].includes(
                    metricKey,
                )
            ) {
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

    for (const duplicate of duplicateValues(ALL_GOLDEN_FIXTURES.map((fixture) => fixture.id))) {
        issues.push(issue('duplicate_fixture', duplicate, `Golden fixture ${duplicate} is registered more than once.`));
    }

    const engine = createCalculatorEngine();
    for (const fixture of ALL_GOLDEN_FIXTURES) {
        const definition = CALCULATOR_DEFINITIONS.find((candidate) => candidate.key === fixture.calculatorKey);
        if (!definition) {
            issues.push(
                issue('fixture_definition_missing', fixture.id, 'Golden fixture references an unknown definition.'),
            );
            continue;
        }
        if (definition.version !== fixture.definitionVersion) {
            issues.push(issue('fixture_definition_version', fixture.id, 'Golden fixture definition version is stale.'));
        }
        if (definition.formula.key !== fixture.formula.key || definition.formula.version !== fixture.formula.version) {
            issues.push(issue('fixture_formula_version', fixture.id, 'Golden fixture formula version is stale.'));
        }

        const execution = engine.calculate(fixture.calculatorKey, fixture.input, fixture.unitSystem);
        const metricMismatch = fixture.expectedMetrics.some((expected) => {
            const metric = execution.result.metrics.find((candidate) => candidate.key === expected.key);
            const viewMetric = execution.viewModel.sections
                .flatMap((section) => section.metrics)
                .find((candidate) => candidate.key === expected.key);
            const tolerance = expected.tolerance ?? 1e-12;
            return (
                !metric ||
                Math.abs(metric.value - expected.siValue) > tolerance ||
                (expected.displayValue !== undefined && viewMetric?.value !== expected.displayValue) ||
                (expected.displayUnit !== undefined && viewMetric?.unit !== expected.displayUnit)
            );
        });
        const shoppingListMismatch = (fixture.expectedShoppingList ?? []).some((expected) => {
            const item = execution.result.shoppingList.find((candidate) => candidate.key === expected.key);
            const tolerance = expected.tolerance ?? 1e-12;
            return (
                !item ||
                Math.abs(item.requiredQuantity - expected.requiredQuantity) > tolerance ||
                Math.abs(item.purchaseQuantity - expected.purchaseQuantity) > tolerance ||
                item.packageCount !== expected.packageCount ||
                (expected.estimatedCostMinor !== undefined &&
                    item.estimatedCost?.minorUnits !== expected.estimatedCostMinor) ||
                (expected.currency !== undefined && item.estimatedCost?.currency !== expected.currency)
            );
        });
        if (!execution.result.ok || metricMismatch || shoppingListMismatch) {
            issues.push(
                issue(
                    'golden_fixture_mismatch',
                    fixture.id,
                    'Golden fixture output does not match the calculator pipeline.',
                ),
            );
        }
    }

    for (const definition of CALCULATOR_DEFINITIONS) {
        if (!ALL_GOLDEN_FIXTURES.some((fixture) => fixture.calculatorKey === definition.key)) {
            issues.push(
                issue('fixture_missing', definition.key, 'Every calculator definition requires a golden fixture.'),
            );
        }
    }

    return {
        valid: issues.length === 0,
        definitions: CALCULATOR_DEFINITIONS.length,
        formulas: FORMULA_PLUGINS.length,
        rules: ruleReferences.length,
        fixtures: ALL_GOLDEN_FIXTURES.length,
        issues,
    };
}
