import { toSi } from './units.ts';

export type FeetInchesParseResult =
    | Readonly<{
          ok: true;
          feet: number;
          inches: number;
          totalInches: number;
          metres: number;
      }>
    | Readonly<{
          ok: false;
          code: 'empty' | 'malformed' | 'negative' | 'inch_range' | 'unsafe';
          message: string;
      }>;

const FEET_AND_INCHES =
    /^(\d+)\s*(?:ft|feet|foot|')\s*(?:(\d+(?:\.\d+)?|\d+\s+\d+\/\d+|\d+\/\d+)\s*(?:in|inches|inch|"))?$/i;
const FEET_ONLY = /^(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')$/i;
const INCHES_ONLY = /^(\d+(?:\.\d+)?|\d+\s+\d+\/\d+|\d+\/\d+)\s*(?:in|inches|inch|")$/i;

function parseInchesMagnitude(token: string): number | null {
    const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(token);
    const fraction = /^(\d+)\/(\d+)$/.exec(token);

    if (mixed) {
        const denominator = Number(mixed[3]);
        return denominator === 0 ? null : Number(mixed[1]) + Number(mixed[2]) / denominator;
    }

    if (fraction) {
        const denominator = Number(fraction[2]);
        return denominator === 0 ? null : Number(fraction[1]) / denominator;
    }

    const value = Number(token);
    return Number.isFinite(value) ? value : null;
}

function success(feet: number, inches: number): FeetInchesParseResult {
    const totalInches = feet * 12 + inches;
    const metres = toSi(totalInches, 'in');

    if (!Number.isSafeInteger(feet) || !Number.isFinite(totalInches) || !Number.isFinite(metres)) {
        return {
            ok: false,
            code: 'unsafe',
            message: 'The feet and inches value is outside the supported numeric range.',
        };
    }

    return { ok: true, feet, inches, totalInches, metres };
}

export function parseFeetInches(raw: unknown): FeetInchesParseResult {
    if (typeof raw !== 'string') {
        return { ok: false, code: 'malformed', message: 'Enter feet and inches as text.' };
    }

    const input = raw.trim().replaceAll('′', "'").replaceAll('″', '"');
    if (input === '') {
        return { ok: false, code: 'empty', message: 'Enter a feet and inches value.' };
    }
    if (input.includes('-')) {
        return { ok: false, code: 'negative', message: 'Feet and inches cannot be negative.' };
    }

    const compound = FEET_AND_INCHES.exec(input);
    if (compound) {
        const feet = Number(compound[1]);
        const inches = compound[2] === undefined ? 0 : parseInchesMagnitude(compound[2]);
        if (inches === null) {
            return { ok: false, code: 'malformed', message: 'Enter a valid inch fraction.' };
        }
        if (inches >= 12) {
            return {
                ok: false,
                code: 'inch_range',
                message: 'When feet are provided, inches must be less than 12.',
            };
        }

        return success(feet, inches);
    }

    const feetOnly = FEET_ONLY.exec(input);
    if (feetOnly) {
        const feetValue = Number(feetOnly[1]);
        const wholeFeet = Math.trunc(feetValue);
        return success(wholeFeet, (feetValue - wholeFeet) * 12);
    }

    const inchesOnly = INCHES_ONLY.exec(input);
    const inchesToken = inchesOnly?.[1];
    if (inchesToken !== undefined) {
        const inches = parseInchesMagnitude(inchesToken);
        if (inches !== null) {
            return success(0, inches);
        }
    }

    return {
        ok: false,
        code: 'malformed',
        message: 'Use an explicit format such as “12 ft 6 in” or “12′ 6″”.',
    };
}
