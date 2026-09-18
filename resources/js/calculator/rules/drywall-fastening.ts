import type { RuleProvenance, VersionRef } from '../contracts.ts';

export const DRYWALL_RULE_SCHEMA_VERSION = '1.0.0';

export type DrywallInstallationType = 'wall' | 'ceiling';
export type DrywallFramingType = 'wood' | 'steel' | 'other';

export type DrywallFasteningRule = Readonly<{
    schemaVersion: typeof DRYWALL_RULE_SCHEMA_VERSION;
    key: string;
    version: string;
    status: 'published' | 'custom';
    installationType: DrywallInstallationType;
    framingApplicability: Readonly<{
        types: readonly DrywallFramingType[];
        maximumSpacingMetres: number;
    }>;
    sheetApplicability: Readonly<{
        thicknessesInches: readonly number[];
        supportedLayers: readonly number[];
        dimensionPolicy: string;
    }>;
    fieldSpacingMetres: number;
    edgeSpacingMetres: number;
    source: Readonly<{
        identifier: string;
        publisher: string;
        sourceType: 'manufacturer_guide' | 'user_input';
        jurisdiction: string;
        citation: string;
        url?: string;
        retrievedDate?: string;
        effectiveDate?: string;
    }>;
    limitations: readonly string[];
    warning: string;
}>;

export type DrywallRuleValidation =
    | Readonly<{ ok: true; value: DrywallFasteningRule; errors: readonly [] }>
    | Readonly<{ ok: false; value: null; errors: readonly string[] }>;

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const STABLE_KEY = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const USG_GUIDE_URL =
    'https://www.usg.com/content/dam/USG_Marketing_Communications/united_states/product_promotional_materials/finished_assets/sheetrock-gypsum-panels-installation-guide-en-J371.pdf';

export const USG_WALL_RULE_REF: VersionRef = {
    key: 'usg_j371_wall_single_layer',
    version: '1.0.0',
    sourceId: 'usg_j371_rev_9_15',
};
export const USG_CEILING_RULE_REF: VersionRef = {
    key: 'usg_j371_ceiling_single_layer',
    version: '1.0.0',
    sourceId: 'usg_j371_rev_9_15',
};
export const CUSTOM_WALL_RULE_REF: VersionRef = {
    key: 'custom_wall_fastening_rule',
    version: DRYWALL_RULE_SCHEMA_VERSION,
    sourceId: 'user_supplied',
};
export const CUSTOM_CEILING_RULE_REF: VersionRef = {
    key: 'custom_ceiling_fastening_rule',
    version: DRYWALL_RULE_SCHEMA_VERSION,
    sourceId: 'user_supplied',
};

export const DRYWALL_RULE_REFERENCES = [
    USG_WALL_RULE_REF,
    USG_CEILING_RULE_REF,
    CUSTOM_WALL_RULE_REF,
    CUSTOM_CEILING_RULE_REF,
] as const;

const SOURCE_CITATION =
    'USG Sheetrock Brand Installation and Finishing Guide, J371/rev. 9-15, Frame Spacing for Single-Layer Application table and Screw Attachment section.';
const SOURCE_LIMITATIONS = [
    'USG product guidance for mechanically screw-attached, single-layer gypsum panels; it is not a universal building-code rule.',
    'Not for fire-rated, acoustically tested, shear, adhesive, resilient-channel, wet-area, or other special assemblies.',
    'Confirm panel thickness, orientation, framing, fastener type and current instructions for the selected product and project.',
] as const;

export const DRYWALL_FASTENING_RULE_SEEDS: readonly unknown[] = [
    {
        schemaVersion: DRYWALL_RULE_SCHEMA_VERSION,
        key: USG_WALL_RULE_REF.key,
        version: USG_WALL_RULE_REF.version,
        status: 'published',
        installationType: 'wall',
        framingApplicability: {
            types: ['wood'],
            maximumSpacingMetres: 0.6096,
        },
        sheetApplicability: {
            thicknessesInches: [0.5, 0.625],
            supportedLayers: [1],
            dimensionPolicy: 'User-entered sheet dimensions; verify the chosen USG panel and orientation.',
        },
        fieldSpacingMetres: 0.4064,
        edgeSpacingMetres: 0.4064,
        source: {
            identifier: USG_WALL_RULE_REF.sourceId,
            publisher: 'USG Corporation',
            sourceType: 'manufacturer_guide',
            jurisdiction: 'United States; USG product guidance',
            citation: SOURCE_CITATION,
            url: USG_GUIDE_URL,
            retrievedDate: '2026-09-14',
        },
        limitations: SOURCE_LIMITATIONS,
        warning:
            'Verify current USG instructions, the selected assembly, design documents, and local code before fastening.',
    },
    {
        schemaVersion: DRYWALL_RULE_SCHEMA_VERSION,
        key: USG_CEILING_RULE_REF.key,
        version: USG_CEILING_RULE_REF.version,
        status: 'published',
        installationType: 'ceiling',
        framingApplicability: {
            types: ['wood'],
            maximumSpacingMetres: 0.4064,
        },
        sheetApplicability: {
            thicknessesInches: [0.5, 0.625],
            supportedLayers: [1],
            dimensionPolicy: 'User-entered sheet dimensions; verify the chosen USG panel and orientation.',
        },
        fieldSpacingMetres: 0.3048,
        edgeSpacingMetres: 0.3048,
        source: {
            identifier: USG_CEILING_RULE_REF.sourceId,
            publisher: 'USG Corporation',
            sourceType: 'manufacturer_guide',
            jurisdiction: 'United States; USG product guidance',
            citation: SOURCE_CITATION,
            url: USG_GUIDE_URL,
            retrievedDate: '2026-09-14',
        },
        limitations: SOURCE_LIMITATIONS,
        warning:
            'Verify current USG instructions, panel orientation, ceiling loading, design documents, and local code before fastening.',
    },
] as const;

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positiveFinite(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function nonEmptyStrings(value: unknown): value is readonly string[] {
    return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim());
}

export function validateDrywallFasteningRule(raw: unknown): DrywallRuleValidation {
    const errors: string[] = [];
    if (!isRecord(raw)) {
        return { ok: false, value: null, errors: ['Rule must be a plain object.'] };
    }

    if (raw.schemaVersion !== DRYWALL_RULE_SCHEMA_VERSION) errors.push('Unsupported drywall rule schema version.');
    if (typeof raw.key !== 'string' || !STABLE_KEY.test(raw.key)) errors.push('Rule key must be stable snake_case.');
    if (typeof raw.version !== 'string' || !SEMVER.test(raw.version))
        errors.push('Rule version must use semantic versioning.');
    if (raw.status !== 'published' && raw.status !== 'custom') errors.push('Rule status must be published or custom.');
    if (raw.installationType !== 'wall' && raw.installationType !== 'ceiling') {
        errors.push('Rule installation type must be wall or ceiling.');
    }

    const framing = raw.framingApplicability;
    if (!isRecord(framing)) {
        errors.push('Rule framing applicability is required.');
    } else {
        const validTypes = ['wood', 'steel', 'other'];
        if (
            !Array.isArray(framing.types) ||
            framing.types.length === 0 ||
            framing.types.some((type) => typeof type !== 'string' || !validTypes.includes(type))
        ) {
            errors.push('Rule framing types are invalid.');
        }
        if (!positiveFinite(framing.maximumSpacingMetres))
            errors.push('Rule maximum framing spacing must be positive and finite.');
    }

    const sheet = raw.sheetApplicability;
    if (!isRecord(sheet)) {
        errors.push('Rule sheet applicability is required.');
    } else {
        if (
            !Array.isArray(sheet.thicknessesInches) ||
            sheet.thicknessesInches.length === 0 ||
            !sheet.thicknessesInches.every(positiveFinite)
        ) {
            errors.push('Rule sheet thickness applicability is invalid.');
        }
        if (
            !Array.isArray(sheet.supportedLayers) ||
            sheet.supportedLayers.length === 0 ||
            !sheet.supportedLayers.every((layer) => Number.isSafeInteger(layer) && layer > 0)
        ) {
            errors.push('Rule layer applicability is invalid.');
        }
        if (typeof sheet.dimensionPolicy !== 'string' || sheet.dimensionPolicy.trim() === '') {
            errors.push('Rule sheet dimension policy is required.');
        }
    }

    if (!positiveFinite(raw.fieldSpacingMetres) || !positiveFinite(raw.edgeSpacingMetres)) {
        errors.push('Rule field and edge spacing must be positive and finite.');
    }

    const source = raw.source;
    if (!isRecord(source)) {
        errors.push('Rule source is required.');
    } else {
        for (const key of ['identifier', 'publisher', 'sourceType', 'jurisdiction', 'citation'] as const) {
            if (typeof source[key] !== 'string' || source[key].trim() === '')
                errors.push(`Rule source ${key} is required.`);
        }
        if (source.sourceType !== 'manufacturer_guide' && source.sourceType !== 'user_input') {
            errors.push('Rule source type is invalid.');
        }
        if (source.url !== undefined && (typeof source.url !== 'string' || !/^https:\/\//.test(source.url))) {
            errors.push('Rule source URL must use HTTPS.');
        }
        for (const dateKey of ['retrievedDate', 'effectiveDate'] as const) {
            const value = source[dateKey];
            if (value !== undefined && (typeof value !== 'string' || !DATE.test(value))) {
                errors.push(`Rule source ${dateKey} is invalid.`);
            }
        }
        if (raw.status === 'published' && (!source.url || !source.retrievedDate)) {
            errors.push('Published rules require a source URL and retrieved date.');
        }
        if (raw.status === 'published' && source.sourceType !== 'manufacturer_guide') {
            errors.push('Published rules require a manufacturer guide source.');
        }
        if (raw.status === 'custom' && source.sourceType !== 'user_input') {
            errors.push('Custom rules require a user-input source.');
        }
    }
    if (!nonEmptyStrings(raw.limitations)) errors.push('Rule limitations are required.');
    if (typeof raw.warning !== 'string' || raw.warning.trim() === '') errors.push('Rule warning is required.');

    return errors.length > 0
        ? { ok: false, value: null, errors }
        : { ok: true, value: raw as DrywallFasteningRule, errors: [] };
}

export function getDrywallFasteningRule(key: string, version: string): DrywallFasteningRule {
    const raw = DRYWALL_FASTENING_RULE_SEEDS.find(
        (candidate) => isRecord(candidate) && candidate.key === key && candidate.version === version,
    );
    const validated = validateDrywallFasteningRule(raw);
    if (!validated.ok) {
        throw new RangeError(
            `Drywall fastening rule ${key}@${version} is unavailable or invalid: ${validated.errors.join(' ')}`,
        );
    }
    return validated.value;
}

export function createCustomDrywallFasteningRule(
    input: Readonly<{
        installationType: DrywallInstallationType;
        framingType: DrywallFramingType;
        framingSpacingMetres: number;
        fieldSpacingMetres: number;
        edgeSpacingMetres: number;
        sheetThicknessInches: number;
        layers: number;
    }>,
): DrywallFasteningRule {
    const ref = input.installationType === 'wall' ? CUSTOM_WALL_RULE_REF : CUSTOM_CEILING_RULE_REF;
    const candidate = {
        schemaVersion: DRYWALL_RULE_SCHEMA_VERSION,
        key: ref.key,
        version: ref.version,
        status: 'custom',
        installationType: input.installationType,
        framingApplicability: {
            types: [input.framingType],
            maximumSpacingMetres: input.framingSpacingMetres,
        },
        sheetApplicability: {
            thicknessesInches: [input.sheetThicknessInches],
            supportedLayers: [input.layers],
            dimensionPolicy: 'User-supplied sheet, framing, field, and edge values.',
        },
        fieldSpacingMetres: input.fieldSpacingMetres,
        edgeSpacingMetres: input.edgeSpacingMetres,
        source: {
            identifier: 'user_supplied',
            publisher: 'User-supplied project inputs',
            sourceType: 'user_input',
            jurisdiction: 'Project-specific; not independently verified',
            citation: 'Custom spacing values entered for this estimate.',
        },
        limitations: [
            'Custom values have not been checked against a code, tested assembly, design document, or manufacturer instruction.',
        ],
        warning:
            'Verify every custom value with current manufacturer instructions, the assembly design, and local code.',
    };
    const validated = validateDrywallFasteningRule(candidate);
    if (!validated.ok) throw new RangeError(validated.errors.join(' '));
    return validated.value;
}

export function drywallRuleProvenance(rule: DrywallFasteningRule): RuleProvenance {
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
