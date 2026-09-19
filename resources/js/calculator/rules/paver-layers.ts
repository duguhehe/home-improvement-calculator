import type { RuleProvenance, VersionRef } from '../contracts.ts';

export const PAVER_LAYER_RULE_SCHEMA_VERSION = '1.0.0';

export type PaverApplicationType = 'patio' | 'walkway' | 'driveway' | 'custom';
export type PaverLayerType = 'aggregate_base' | 'bedding_layer';

export type PaverLayerRule = Readonly<{
    schemaVersion: typeof PAVER_LAYER_RULE_SCHEMA_VERSION;
    key: string;
    version: string;
    status: 'published' | 'custom';
    applicationTypes: readonly PaverApplicationType[];
    layerType: PaverLayerType;
    materialScope: string;
    compactedDepth: Readonly<{
        kind: 'range' | 'minimum' | 'custom';
        minimumMetres: number;
        maximumMetres?: number;
        citedUnit: string;
    }>;
    referenceOnly: boolean;
    userConfirmationRequired: boolean;
    source: Readonly<{
        identifier: string;
        publisher: string;
        sourceType: 'manufacturer_installation_guidance' | 'user_input';
        jurisdiction: string;
        citation: string;
        url?: string;
        retrievedDate?: string;
        effectiveDate?: string;
    }>;
    limitations: readonly string[];
    warnings: readonly string[];
}>;

export type PaverLayerRuleValidation =
    | Readonly<{ ok: true; value: PaverLayerRule; errors: readonly [] }>
    | Readonly<{ ok: false; value: null; errors: readonly string[] }>;

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const STABLE_KEY = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const BELGARD_INSTALLATION_URL = 'https://www.belgard.com/plan-design/installation-beyond/installation/';

export const BELGARD_BASE_REFERENCE_REF: VersionRef = {
    key: 'belgard_pedestrian_base_4_6in_reference',
    version: '1.0.0',
    sourceId: 'belgard_installation_guidelines_2026_09_18',
};
export const BELGARD_BEDDING_REFERENCE_REF: VersionRef = {
    key: 'belgard_pedestrian_bedding_1in_reference',
    version: '1.0.0',
    sourceId: 'belgard_installation_guidelines_2026_09_18',
};
export const CUSTOM_BASE_RULE_REF: VersionRef = {
    key: 'custom_aggregate_base_reference',
    version: PAVER_LAYER_RULE_SCHEMA_VERSION,
    sourceId: 'user_supplied',
};
export const CUSTOM_BEDDING_RULE_REF: VersionRef = {
    key: 'custom_bedding_layer_reference',
    version: PAVER_LAYER_RULE_SCHEMA_VERSION,
    sourceId: 'user_supplied',
};

export const PAVER_LAYER_RULE_REFERENCES = [
    BELGARD_BASE_REFERENCE_REF,
    BELGARD_BEDDING_REFERENCE_REF,
    CUSTOM_BASE_RULE_REF,
    CUSTOM_BEDDING_RULE_REF,
] as const;

const BELGARD_LIMITATIONS = [
    'Manufacturer installation guidance for conventional residential concrete pavers; it is not a structural design or universal code rule.',
    'Soil, drainage, climate, frost, loading, paver system, and project-specific conditions can require a different section.',
    'Not for permeable paving, weak subgrade, commercial or heavy loading, or a tested proprietary assembly without project-specific design.',
] as const;
const BELGARD_WARNINGS = [
    'Confirm the final section with current manufacturer instructions, local requirements, the material supplier, and a qualified designer when conditions warrant.',
    'The source does not provide a loose-volume multiplier or bulk density; enter only supplier- or site-confirmed values.',
] as const;

export const PAVER_LAYER_RULE_SEEDS: readonly unknown[] = [
    {
        schemaVersion: PAVER_LAYER_RULE_SCHEMA_VERSION,
        key: BELGARD_BASE_REFERENCE_REF.key,
        version: BELGARD_BASE_REFERENCE_REF.version,
        status: 'published',
        applicationTypes: ['patio', 'walkway'],
        layerType: 'aggregate_base',
        materialScope: 'Compacted granular aggregate below conventional residential concrete pavers.',
        compactedDepth: {
            kind: 'range',
            minimumMetres: 0.1016,
            maximumMetres: 0.1524,
            citedUnit: '4–6 in compacted granular aggregate',
        },
        referenceOnly: true,
        userConfirmationRequired: true,
        source: {
            identifier: BELGARD_BASE_REFERENCE_REF.sourceId,
            publisher: 'Belgard',
            sourceType: 'manufacturer_installation_guidance',
            jurisdiction: 'United States; Belgard residential installation guidance',
            citation: 'Paver and Wall Installation Guidelines, “Base” section.',
            url: BELGARD_INSTALLATION_URL,
            retrievedDate: '2026-09-18',
        },
        limitations: BELGARD_LIMITATIONS,
        warnings: BELGARD_WARNINGS,
    },
    {
        schemaVersion: PAVER_LAYER_RULE_SCHEMA_VERSION,
        key: BELGARD_BEDDING_REFERENCE_REF.key,
        version: BELGARD_BEDDING_REFERENCE_REF.version,
        status: 'published',
        applicationTypes: ['patio', 'walkway'],
        layerType: 'bedding_layer',
        materialScope: 'Leveled bedding sand over a conventional compacted aggregate base.',
        compactedDepth: {
            kind: 'minimum',
            minimumMetres: 0.0254,
            citedUnit: 'at least 1 in bedding sand',
        },
        referenceOnly: true,
        userConfirmationRequired: true,
        source: {
            identifier: BELGARD_BEDDING_REFERENCE_REF.sourceId,
            publisher: 'Belgard',
            sourceType: 'manufacturer_installation_guidance',
            jurisdiction: 'United States; Belgard residential installation guidance',
            citation: 'Paver and Wall Installation Guidelines, “Bedding Sand” section.',
            url: BELGARD_INSTALLATION_URL,
            retrievedDate: '2026-09-18',
        },
        limitations: BELGARD_LIMITATIONS,
        warnings: BELGARD_WARNINGS,
    },
] as const;

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyStrings(value: unknown): value is readonly string[] {
    return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim());
}

function positiveFinite(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function validatePaverLayerRule(raw: unknown): PaverLayerRuleValidation {
    const errors: string[] = [];
    if (!isRecord(raw)) return { ok: false, value: null, errors: ['Rule must be a plain object.'] };
    if (raw.schemaVersion !== PAVER_LAYER_RULE_SCHEMA_VERSION)
        errors.push('Unsupported paver layer rule schema version.');
    if (typeof raw.key !== 'string' || !STABLE_KEY.test(raw.key)) errors.push('Rule key must use stable snake_case.');
    if (typeof raw.version !== 'string' || !SEMVER.test(raw.version))
        errors.push('Rule version must use semantic versioning.');
    if (raw.status !== 'published' && raw.status !== 'custom') errors.push('Rule status must be published or custom.');
    if (raw.layerType !== 'aggregate_base' && raw.layerType !== 'bedding_layer')
        errors.push('Rule layer type is invalid.');
    const applications = ['patio', 'walkway', 'driveway', 'custom'];
    if (
        !Array.isArray(raw.applicationTypes) ||
        raw.applicationTypes.length === 0 ||
        raw.applicationTypes.some((value) => typeof value !== 'string' || !applications.includes(value))
    ) {
        errors.push('Rule application types are invalid.');
    }
    if (typeof raw.materialScope !== 'string' || raw.materialScope.trim() === '')
        errors.push('Rule material scope is required.');
    const depth = raw.compactedDepth;
    if (!isRecord(depth)) {
        errors.push('Rule compacted-depth reference is required.');
    } else {
        if (depth.kind !== 'range' && depth.kind !== 'minimum' && depth.kind !== 'custom')
            errors.push('Rule depth kind is invalid.');
        if (!positiveFinite(depth.minimumMetres)) errors.push('Rule minimum compacted depth must be positive.');
        if (
            depth.maximumMetres !== undefined &&
            (!positiveFinite(depth.maximumMetres) ||
                (positiveFinite(depth.minimumMetres) && depth.maximumMetres < depth.minimumMetres))
        )
            errors.push('Rule maximum compacted depth is invalid.');
        if (depth.kind === 'range' && depth.maximumMetres === undefined)
            errors.push('Range rules require a maximum compacted depth.');
        if (typeof depth.citedUnit !== 'string' || depth.citedUnit.trim() === '')
            errors.push('Rule cited depth text is required.');
    }
    if (typeof raw.referenceOnly !== 'boolean' || typeof raw.userConfirmationRequired !== 'boolean')
        errors.push('Rule reference and confirmation flags are required.');
    const source = raw.source;
    if (!isRecord(source)) {
        errors.push('Rule source is required.');
    } else {
        for (const key of ['identifier', 'publisher', 'sourceType', 'jurisdiction', 'citation'] as const) {
            if (typeof source[key] !== 'string' || source[key].trim() === '')
                errors.push(`Rule source ${key} is required.`);
        }
        if (source.sourceType !== 'manufacturer_installation_guidance' && source.sourceType !== 'user_input')
            errors.push('Rule source type is invalid.');
        if (source.url !== undefined && (typeof source.url !== 'string' || !/^https:\/\//.test(source.url)))
            errors.push('Rule source URL must use HTTPS.');
        for (const key of ['retrievedDate', 'effectiveDate'] as const) {
            const value = source[key];
            if (value !== undefined && (typeof value !== 'string' || !DATE.test(value)))
                errors.push(`Rule source ${key} is invalid.`);
        }
        if (
            raw.status === 'published' &&
            (!source.url || !source.retrievedDate || source.sourceType !== 'manufacturer_installation_guidance')
        )
            errors.push('Published rules require manufacturer guidance, a URL, and a retrieved date.');
        if (raw.status === 'custom' && source.sourceType !== 'user_input')
            errors.push('Custom rules require user-input provenance.');
    }
    if (!nonEmptyStrings(raw.limitations)) errors.push('Rule limitations are required.');
    if (!nonEmptyStrings(raw.warnings)) errors.push('Rule warnings are required.');
    return errors.length > 0
        ? { ok: false, value: null, errors }
        : { ok: true, value: raw as PaverLayerRule, errors: [] };
}

export function getPaverLayerRule(key: string, version: string): PaverLayerRule {
    const raw = PAVER_LAYER_RULE_SEEDS.find(
        (candidate) => isRecord(candidate) && candidate.key === key && candidate.version === version,
    );
    const validated = validatePaverLayerRule(raw);
    if (!validated.ok)
        throw new RangeError(
            `Paver layer rule ${key}@${version} is unavailable or invalid: ${validated.errors.join(' ')}`,
        );
    return validated.value;
}

export function createCustomPaverLayerRule(
    layerType: PaverLayerType,
    applicationType: PaverApplicationType,
    depthMetres: number,
): PaverLayerRule {
    const ref = layerType === 'aggregate_base' ? CUSTOM_BASE_RULE_REF : CUSTOM_BEDDING_RULE_REF;
    const candidate = {
        schemaVersion: PAVER_LAYER_RULE_SCHEMA_VERSION,
        key: ref.key,
        version: ref.version,
        status: 'custom',
        applicationTypes: [applicationType],
        layerType,
        materialScope: 'User-labeled project material and user-confirmed compacted depth.',
        compactedDepth: {
            kind: 'custom',
            minimumMetres: depthMetres,
            maximumMetres: depthMetres,
            citedUnit: 'User-supplied compacted depth.',
        },
        referenceOnly: false,
        userConfirmationRequired: true,
        source: {
            identifier: 'user_supplied',
            publisher: 'User-supplied project inputs',
            sourceType: 'user_input',
            jurisdiction: 'Project-specific; not independently verified',
            citation: 'Custom depth selected and confirmed for this estimate.',
        },
        limitations: [
            'The custom depth has not been checked against site conditions, structural requirements, local requirements, or manufacturer instructions.',
        ],
        warnings: [
            'Verify the custom section with current manufacturer guidance, local requirements, the supplier, and a qualified designer when conditions warrant.',
        ],
    };
    const validated = validatePaverLayerRule(candidate);
    if (!validated.ok) throw new RangeError(validated.errors.join(' '));
    return validated.value;
}

export function paverLayerRuleProvenance(rule: PaverLayerRule): RuleProvenance {
    return {
        key: rule.key,
        version: rule.version,
        sourceId: rule.source.identifier,
        publisher: rule.source.publisher,
        sourceType: rule.source.sourceType,
        jurisdiction: rule.source.jurisdiction,
        citation: rule.source.citation,
        ...(rule.source.url ? { sourceUrl: rule.source.url } : {}),
        ...(rule.source.retrievedDate ? { retrievedDate: rule.source.retrievedDate } : {}),
        ...(rule.source.effectiveDate ? { effectiveDate: rule.source.effectiveDate } : {}),
        limitations: rule.limitations,
    };
}
