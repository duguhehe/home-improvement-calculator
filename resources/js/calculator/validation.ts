import type { FieldError, NormalizedInput, NormalizedObject, NormalizedValue, UnitSystem } from './contracts.ts';
import type {
    AreaCollectionFieldDefinition,
    CalculatorDefinition,
    FieldDefinition,
    MaterialLayerCollectionFieldDefinition,
    SafeRange,
    SegmentCollectionFieldDefinition,
} from './definition.ts';
import { parseFeetInches } from './feet-inches.ts';
import { getUnitDefinition, toSi } from './units.ts';

export type RawCalculatorInput = Readonly<Record<string, unknown>>;

export type NormalizationResult =
    | Readonly<{ ok: true; value: NormalizedInput; errors: readonly [] }>
    | Readonly<{ ok: false; value: null; errors: readonly FieldError[] }>;

const DECIMAL_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

export function parseFiniteDecimal(raw: unknown): number | null {
    if (typeof raw === 'number') {
        return Number.isFinite(raw) ? raw : null;
    }
    if (typeof raw !== 'string') {
        return null;
    }

    const value = raw.trim();
    if (value === '' || !DECIMAL_PATTERN.test(value)) {
        return null;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

export function isWithinSafeRange(value: number, range: SafeRange): boolean {
    return Number.isFinite(value) && value >= range.min && value <= range.max;
}

function requiredError(field: FieldDefinition): FieldError {
    return { field: field.key, code: 'required', message: `${field.label} is required.` };
}

function rangeError(field: FieldDefinition, range: SafeRange): FieldError {
    return {
        field: field.key,
        code: 'out_of_range',
        message: `${field.label} must be between ${range.min} and ${range.max}.`,
    };
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function segmentError(field: string, code: string, message: string): FieldError {
    return { field, code, message };
}

function parseSegmentLength(
    raw: unknown,
    unit: unknown,
    field: SegmentCollectionFieldDefinition | AreaCollectionFieldDefinition,
    unitSystem: UnitSystem,
    range: SafeRange,
): number | null {
    if (unitSystem === 'imperial' && field.imperialFormat === 'feet_inches') {
        const parsed = parseFeetInches(raw);
        return parsed.ok && isWithinSafeRange(parsed.metres, range) ? parsed.metres : null;
    }

    const numeric = parseFiniteDecimal(raw);
    const unitCode = unit ?? field.defaultUnit[unitSystem];
    if (
        numeric === null ||
        typeof unitCode !== 'string' ||
        !field.units[unitSystem].includes(unitCode as never) ||
        getUnitDefinition(unitCode as never).category !== 'length'
    ) {
        return null;
    }

    try {
        const metres = toSi(numeric, unitCode as never);
        return isWithinSafeRange(metres, range) ? metres : null;
    } catch {
        return null;
    }
}

function normalizeAreaCollection(
    field: AreaCollectionFieldDefinition,
    raw: unknown,
    unitSystem: UnitSystem,
): { value?: NormalizedValue; errors: readonly FieldError[] } {
    if (!Array.isArray(raw)) {
        return {
            errors: [segmentError(field.key, 'invalid_areas', `${field.label} must be a list of rectangular areas.`)],
        };
    }
    if (raw.length < field.minItems || raw.length > field.maxItems) {
        return {
            errors: [
                segmentError(
                    field.key,
                    'area_count',
                    `${field.label} must contain between ${field.minItems} and ${field.maxItems} areas.`,
                ),
            ],
        };
    }

    const errors: FieldError[] = [];
    const areas: NormalizedObject[] = [];
    raw.forEach((candidate, areaIndex) => {
        const basePath = `${field.key}.${areaIndex}`;
        if (!isRecord(candidate)) {
            errors.push(segmentError(basePath, 'invalid_area', `Area ${areaIndex + 1} is invalid.`));
            return;
        }

        const unit = candidate.unit ?? field.defaultUnit[unitSystem];
        const length = parseSegmentLength(candidate.length, unit, field, unitSystem, field.safeLengthRangeSi);
        const width = parseSegmentLength(candidate.width, unit, field, unitSystem, field.safeLengthRangeSi);
        if (length === null) {
            errors.push(
                segmentError(
                    `${basePath}.length`,
                    'invalid_area_length',
                    `Area ${areaIndex + 1} length must be a valid supported length.`,
                ),
            );
        }
        if (width === null) {
            errors.push(
                segmentError(
                    `${basePath}.width`,
                    'invalid_area_width',
                    `Area ${areaIndex + 1} width must be a valid supported length.`,
                ),
            );
        }
        if (length !== null && width !== null) {
            areas.push({ length, width });
        }
    });

    return errors.length > 0 ? { errors } : { value: areas, errors: [] };
}

const PURCHASE_METHODS = ['none', 'bulk_volume', 'bulk_mass', 'volume_package', 'mass_package'] as const;
const DENSITY_BASES = ['purchase_loose_bulk'] as const;
const PRICE_UNITS = ['package', 'l', 'm3', 'ft3', 'yd3', 'kg', 'lb', 'us_ton'] as const;

function optionalString(candidate: Readonly<Record<string, unknown>>, key: string): string | undefined {
    const raw = candidate[key];
    return typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : undefined;
}

function normalizeNestedMeasurement(
    candidate: Readonly<Record<string, unknown>>,
    valueKey: string,
    unitKey: string,
    units: readonly string[],
    defaultUnit: string,
    expectedCategory: 'length' | 'volume' | 'mass' | 'density',
    range: SafeRange,
): number | null | undefined {
    const raw = candidate[valueKey];
    if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) return undefined;
    const numeric = parseFiniteDecimal(raw);
    const unit = candidate[unitKey] ?? defaultUnit;
    if (
        numeric === null ||
        typeof unit !== 'string' ||
        !units.includes(unit) ||
        getUnitDefinition(unit as never).category !== expectedCategory
    ) {
        return null;
    }
    try {
        const siValue = toSi(numeric, unit as never);
        return isWithinSafeRange(siValue, range) ? siValue : null;
    } catch {
        return null;
    }
}

function normalizeMaterialLayerCollection(
    field: MaterialLayerCollectionFieldDefinition,
    raw: unknown,
    unitSystem: UnitSystem,
): { value?: NormalizedValue; errors: readonly FieldError[] } {
    if (!Array.isArray(raw)) {
        return {
            errors: [segmentError(field.key, 'invalid_layers', `${field.label} must be a list of material layers.`)],
        };
    }
    if (raw.length < field.minItems || raw.length > field.maxItems) {
        return {
            errors: [
                segmentError(
                    field.key,
                    'layer_count',
                    `${field.label} must contain between ${field.minItems} and ${field.maxItems} layers.`,
                ),
            ],
        };
    }

    const errors: FieldError[] = [];
    const layers: NormalizedObject[] = [];
    const seenKeys = new Set<string>();
    raw.forEach((candidate, index) => {
        const basePath = `${field.key}.${index}`;
        if (!isRecord(candidate)) {
            errors.push(segmentError(basePath, 'invalid_layer', `Layer ${index + 1} is invalid.`));
            return;
        }
        const key = optionalString(candidate, 'key');
        if (!key || !field.layerKeys.includes(key) || seenKeys.has(key)) {
            errors.push(segmentError(`${basePath}.key`, 'invalid_layer_key', `Layer ${index + 1} has an invalid key.`));
            return;
        }
        seenKeys.add(key);
        const enabled = candidate.enabled;
        if (typeof enabled !== 'boolean') {
            errors.push(
                segmentError(
                    `${basePath}.enabled`,
                    'invalid_layer_enabled',
                    `Layer ${index + 1} enabled state is invalid.`,
                ),
            );
            return;
        }
        const materialLabel = optionalString(candidate, 'material_label');
        if (!materialLabel || materialLabel.length > 80) {
            errors.push(
                segmentError(
                    `${basePath}.material_label`,
                    'invalid_material_label',
                    `Layer ${index + 1} needs a material label of 80 characters or fewer.`,
                ),
            );
        }

        const normalized: Record<string, NormalizedValue> = {
            key,
            enabled,
            material_label: materialLabel ?? '',
        };
        if (!enabled) {
            layers.push(normalized);
            return;
        }

        const ruleKey = optionalString(candidate, 'rule_key');
        const purchaseMethod = optionalString(candidate, 'purchase_method');
        const depthConfirmed = candidate.depth_confirmed;
        const compactedDepth = normalizeNestedMeasurement(
            candidate,
            'compacted_depth',
            'compacted_depth_unit',
            field.depthUnits[unitSystem],
            field.defaultDepthUnit[unitSystem],
            'length',
            field.safeDepthRangeSi,
        );
        const multiplier = parseFiniteDecimal(candidate.loose_volume_multiplier);
        const waste = parseFiniteDecimal(candidate.waste_percentage);
        if (!ruleKey) errors.push(segmentError(`${basePath}.rule_key`, 'rule_required', 'Choose a layer reference.'));
        if (typeof depthConfirmed !== 'boolean') {
            errors.push(
                segmentError(`${basePath}.depth_confirmed`, 'confirmation_required', 'Confirm the final depth.'),
            );
        }
        if (compactedDepth === null || compactedDepth === undefined) {
            errors.push(segmentError(`${basePath}.compacted_depth`, 'invalid_depth', 'Enter a valid compacted depth.'));
        }
        if (multiplier === null || !isWithinSafeRange(multiplier, field.safeMultiplierRange)) {
            errors.push(
                segmentError(
                    `${basePath}.loose_volume_multiplier`,
                    'invalid_multiplier',
                    `Loose-volume multiplier must be between ${field.safeMultiplierRange.min} and ${field.safeMultiplierRange.max}.`,
                ),
            );
        }
        if (waste === null || !isWithinSafeRange(waste, field.safeWasteRange)) {
            errors.push(
                segmentError(
                    `${basePath}.waste_percentage`,
                    'invalid_waste',
                    `Waste percentage must be between ${field.safeWasteRange.min} and ${field.safeWasteRange.max}.`,
                ),
            );
        }
        if (!purchaseMethod || !PURCHASE_METHODS.includes(purchaseMethod as (typeof PURCHASE_METHODS)[number])) {
            errors.push(
                segmentError(
                    `${basePath}.purchase_method`,
                    'invalid_purchase_method',
                    'Choose a valid purchase method.',
                ),
            );
        }

        const density = normalizeNestedMeasurement(
            candidate,
            'purchase_bulk_density',
            'purchase_bulk_density_unit',
            field.densityUnits[unitSystem],
            field.defaultDensityUnit[unitSystem],
            'density',
            field.safeDensityRangeSi,
        );
        const packageVolume = normalizeNestedMeasurement(
            candidate,
            'volume_per_package',
            'volume_per_package_unit',
            field.volumeUnits[unitSystem],
            field.defaultVolumeUnit[unitSystem],
            'volume',
            field.safePackageVolumeRangeSi,
        );
        const packageMass = normalizeNestedMeasurement(
            candidate,
            'mass_per_package',
            'mass_per_package_unit',
            field.massUnits[unitSystem],
            field.defaultMassUnit[unitSystem],
            'mass',
            field.safePackageMassRangeSi,
        );
        if (density === null)
            errors.push(segmentError(`${basePath}.purchase_bulk_density`, 'invalid_density', 'Enter a valid density.'));
        if (packageVolume === null)
            errors.push(
                segmentError(
                    `${basePath}.volume_per_package`,
                    'invalid_package_volume',
                    'Enter a valid package volume.',
                ),
            );
        if (packageMass === null)
            errors.push(
                segmentError(`${basePath}.mass_per_package`, 'invalid_package_mass', 'Enter a valid package mass.'),
            );

        const densityBasis = optionalString(candidate, 'density_basis');
        if (densityBasis !== undefined && !DENSITY_BASES.includes(densityBasis as (typeof DENSITY_BASES)[number])) {
            errors.push(
                segmentError(`${basePath}.density_basis`, 'invalid_density_basis', 'Choose a valid density basis.'),
            );
        }
        const unitPrice = optionalString(candidate, 'unit_price');
        const currency = optionalString(candidate, 'currency');
        const priceUnit = optionalString(candidate, 'price_unit');
        if (unitPrice !== undefined && parseFiniteDecimal(unitPrice) === null) {
            errors.push(segmentError(`${basePath}.unit_price`, 'invalid_price', 'Enter a valid non-negative price.'));
        }
        if (currency !== undefined && !/^[A-Za-z]{3}$/.test(currency)) {
            errors.push(
                segmentError(`${basePath}.currency`, 'invalid_currency', 'Enter a three-letter currency code.'),
            );
        }
        if (priceUnit !== undefined && !PRICE_UNITS.includes(priceUnit as (typeof PRICE_UNITS)[number])) {
            errors.push(segmentError(`${basePath}.price_unit`, 'invalid_price_unit', 'Choose a valid price unit.'));
        }

        if (ruleKey) normalized.rule_key = ruleKey;
        if (typeof depthConfirmed === 'boolean') normalized.depth_confirmed = depthConfirmed;
        if (compactedDepth !== null && compactedDepth !== undefined) normalized.compacted_depth = compactedDepth;
        if (multiplier !== null) normalized.loose_volume_multiplier = multiplier;
        if (waste !== null) normalized.waste_percentage = waste;
        if (purchaseMethod) normalized.purchase_method = purchaseMethod;
        if (density !== null && density !== undefined) normalized.purchase_bulk_density = density;
        if (densityBasis) normalized.density_basis = densityBasis;
        if (packageVolume !== null && packageVolume !== undefined) normalized.volume_per_package = packageVolume;
        if (packageMass !== null && packageMass !== undefined) normalized.mass_per_package = packageMass;
        if (unitPrice) normalized.unit_price = unitPrice;
        if (priceUnit) normalized.price_unit = priceUnit;
        if (currency) normalized.currency = currency.toUpperCase();
        layers.push(normalized);
    });

    return errors.length > 0 ? { errors } : { value: layers, errors: [] };
}

function normalizeSegmentCollection(
    field: SegmentCollectionFieldDefinition,
    raw: unknown,
    unitSystem: UnitSystem,
): { value?: NormalizedValue; errors: readonly FieldError[] } {
    if (!Array.isArray(raw)) {
        return {
            errors: [segmentError(field.key, 'invalid_segments', `${field.label} must be a list of fence segments.`)],
        };
    }
    if (raw.length < field.minItems || raw.length > field.maxItems) {
        return {
            errors: [
                segmentError(
                    field.key,
                    'segment_count',
                    `${field.label} must contain between ${field.minItems} and ${field.maxItems} segments.`,
                ),
            ],
        };
    }

    const errors: FieldError[] = [];
    const segments: NormalizedObject[] = [];

    raw.forEach((candidate, segmentIndex) => {
        const basePath = `${field.key}.${segmentIndex}`;
        if (!isRecord(candidate)) {
            errors.push(segmentError(basePath, 'invalid_segment', `Segment ${segmentIndex + 1} is invalid.`));
            return;
        }

        const unit = candidate.unit ?? field.defaultUnit[unitSystem];
        const length = parseSegmentLength(candidate.length, unit, field, unitSystem, field.safeLengthRangeSi);
        if (length === null) {
            errors.push(
                segmentError(
                    `${basePath}.length`,
                    'invalid_segment_length',
                    `Segment ${segmentIndex + 1} length must be a valid supported length.`,
                ),
            );
        }

        const sharedStart = candidate.shared_start ?? false;
        if (typeof sharedStart !== 'boolean' || (segmentIndex === 0 && sharedStart)) {
            errors.push(
                segmentError(
                    `${basePath}.shared_start`,
                    'invalid_shared_start',
                    segmentIndex === 0
                        ? 'The first segment cannot share its start with a previous segment.'
                        : `Segment ${segmentIndex + 1} shared-corner setting is invalid.`,
                ),
            );
        }

        const rawReserved = candidate.reserved_spans ?? [];
        const reservedSpans: NormalizedObject[] = [];
        if (!Array.isArray(rawReserved) || rawReserved.length > field.maxReservedSpans) {
            errors.push(
                segmentError(
                    `${basePath}.reserved_spans`,
                    'reserved_span_count',
                    `Segment ${segmentIndex + 1} supports up to ${field.maxReservedSpans} reserved spans.`,
                ),
            );
        } else {
            rawReserved.forEach((span, spanIndex) => {
                const spanPath = `${basePath}.reserved_spans.${spanIndex}`;
                if (!isRecord(span)) {
                    errors.push(segmentError(spanPath, 'invalid_reserved_span', 'Reserved span is invalid.'));
                    return;
                }
                const start = parseSegmentLength(span.start, unit, field, unitSystem, {
                    min: 0,
                    max: field.safeLengthRangeSi.max,
                });
                const width = parseSegmentLength(span.width, unit, field, unitSystem, field.safeLengthRangeSi);
                if (start === null) {
                    errors.push(
                        segmentError(`${spanPath}.start`, 'invalid_reserved_start', 'Reserved span start is invalid.'),
                    );
                }
                if (width === null) {
                    errors.push(
                        segmentError(`${spanPath}.width`, 'invalid_reserved_width', 'Reserved span width is invalid.'),
                    );
                }
                if (start !== null && width !== null) {
                    reservedSpans.push({ start, width });
                }
            });
        }

        const rawFixed = candidate.fixed_positions ?? [];
        const fixedPositions: number[] = [];
        if (!Array.isArray(rawFixed) || rawFixed.length > field.maxFixedPositions) {
            errors.push(
                segmentError(
                    `${basePath}.fixed_positions`,
                    'fixed_position_count',
                    `Segment ${segmentIndex + 1} supports up to ${field.maxFixedPositions} fixed post positions.`,
                ),
            );
        } else {
            rawFixed.forEach((position, positionIndex) => {
                const parsed = parseSegmentLength(position, unit, field, unitSystem, field.safeLengthRangeSi);
                if (parsed === null) {
                    errors.push(
                        segmentError(
                            `${basePath}.fixed_positions.${positionIndex}`,
                            'invalid_fixed_position',
                            'Fixed post position is invalid.',
                        ),
                    );
                } else {
                    fixedPositions.push(parsed);
                }
            });
        }

        if (length !== null && typeof sharedStart === 'boolean') {
            segments.push({
                length,
                shared_start: sharedStart,
                reserved_spans: reservedSpans,
                fixed_positions: fixedPositions,
            });
        }
    });

    return errors.length > 0 ? { errors } : { value: segments, errors: [] };
}

function normalizeField(
    field: FieldDefinition,
    rawInput: RawCalculatorInput,
    unitSystem: UnitSystem,
): { value?: NormalizedValue; error?: FieldError; errors?: readonly FieldError[] } {
    const raw = rawInput[field.key];
    const missing = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');

    if (missing) {
        return field.required ? { error: requiredError(field) } : {};
    }

    if (field.kind === 'segment_collection') {
        const result = normalizeSegmentCollection(field, raw, unitSystem);
        return result.errors.length > 0 ? { errors: result.errors } : { value: result.value };
    }

    if (field.kind === 'area_collection') {
        const result = normalizeAreaCollection(field, raw, unitSystem);
        return result.errors.length > 0 ? { errors: result.errors } : { value: result.value };
    }

    if (field.kind === 'material_layer_collection') {
        const result = normalizeMaterialLayerCollection(field, raw, unitSystem);
        return result.errors.length > 0 ? { errors: result.errors } : { value: result.value };
    }

    if (field.kind === 'boolean') {
        if (typeof raw !== 'boolean') {
            return {
                error: { field: field.key, code: 'invalid_boolean', message: `${field.label} must be true or false.` },
            };
        }
        return { value: raw };
    }

    if (field.kind === 'select') {
        if (typeof raw !== 'string' || !field.options.some((option) => option.value === raw)) {
            return {
                error: { field: field.key, code: 'invalid_option', message: `Choose a valid ${field.label}.` },
            };
        }
        return { value: raw };
    }

    if (field.kind === 'currency') {
        if (typeof raw !== 'string' || !/^[A-Za-z]{3}$/.test(raw.trim())) {
            return {
                error: {
                    field: field.key,
                    code: 'invalid_currency',
                    message: `${field.label} must be a three-letter currency code such as USD.`,
                },
            };
        }
        return { value: raw.trim().toUpperCase() };
    }

    if (field.kind === 'measurement') {
        if (unitSystem === 'imperial' && field.imperialFormat === 'feet_inches') {
            const result = parseFeetInches(raw);
            if (!result.ok) {
                return { error: { field: field.key, code: result.code, message: result.message } };
            }
            if (!isWithinSafeRange(result.metres, field.safeRangeSi)) {
                return { error: rangeError(field, field.safeRangeSi) };
            }
            return { value: result.metres };
        }

        const numericValue = parseFiniteDecimal(raw);
        if (numericValue === null) {
            return {
                error: { field: field.key, code: 'invalid_number', message: `${field.label} must be a finite number.` },
            };
        }

        const unit = rawInput[`${field.key}_unit`] ?? field.defaultUnit[unitSystem];
        if (typeof unit !== 'string' || !field.units[unitSystem].includes(unit as never)) {
            return {
                error: { field: field.key, code: 'invalid_unit', message: `Choose a valid unit for ${field.label}.` },
            };
        }
        const definition = getUnitDefinition(unit as never);
        if (definition.category !== field.quantity) {
            return {
                error: { field: field.key, code: 'invalid_unit', message: `Choose a valid unit for ${field.label}.` },
            };
        }

        let siValue: number;
        try {
            siValue = toSi(numericValue, unit as never);
        } catch {
            return {
                error: {
                    field: field.key,
                    code: 'unsafe_number',
                    message: `${field.label} is outside the supported numeric range.`,
                },
            };
        }
        if (!isWithinSafeRange(siValue, field.safeRangeSi)) {
            return { error: rangeError(field, field.safeRangeSi) };
        }
        return { value: siValue };
    }

    const numericValue = parseFiniteDecimal(raw);
    if (numericValue === null) {
        return {
            error: { field: field.key, code: 'invalid_number', message: `${field.label} must be a finite number.` },
        };
    }
    if (!isWithinSafeRange(numericValue, field.safeRange)) {
        return { error: rangeError(field, field.safeRange) };
    }
    if (field.kind === 'money') {
        return { value: typeof raw === 'string' ? raw.trim() : numericValue.toString() };
    }
    return { value: numericValue };
}

export function normalizeCalculatorInput(
    definition: CalculatorDefinition,
    rawInput: RawCalculatorInput,
    unitSystem: UnitSystem,
): NormalizationResult {
    if (!definition.unitSystems.includes(unitSystem)) {
        return {
            ok: false,
            value: null,
            errors: [{ field: 'unit_system', code: 'unsupported', message: 'Choose a supported unit system.' }],
        };
    }

    const normalized: Record<string, NormalizedValue> = {};
    const errors: FieldError[] = [];

    for (const field of definition.fields) {
        const result = normalizeField(field, rawInput, unitSystem);
        if (result.error) {
            errors.push(result.error);
        } else if (result.errors) {
            errors.push(...result.errors);
        } else if (result.value !== undefined) {
            normalized[field.key] = result.value;
        }
    }

    return errors.length > 0 ? { ok: false, value: null, errors } : { ok: true, value: normalized, errors: [] };
}
