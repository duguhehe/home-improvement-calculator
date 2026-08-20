import type { FieldError, NormalizedInput, NormalizedValue, UnitSystem } from './contracts.ts';
import type { CalculatorDefinition, FieldDefinition, SafeRange } from './definition.ts';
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

function normalizeField(
    field: FieldDefinition,
    rawInput: RawCalculatorInput,
    unitSystem: UnitSystem,
): { value?: NormalizedValue; error?: FieldError } {
    const raw = rawInput[field.key];
    const missing = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');

    if (missing) {
        return field.required ? { error: requiredError(field) } : {};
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
        } else if (result.value !== undefined) {
            normalized[field.key] = result.value;
        }
    }

    return errors.length > 0 ? { ok: false, value: null, errors } : { ok: true, value: normalized, errors: [] };
}
