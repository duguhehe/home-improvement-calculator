import type { UnitSystem } from '../contracts.ts';
import { parseFeetInches } from '../feet-inches.ts';
import { fromSi, toSi } from '../units.ts';
import { parseFiniteDecimal } from '../validation.ts';

export function inputLengthToMetres(raw: string, unitSystem: UnitSystem): number | null {
    if (raw.trim() === '') {
        return null;
    }
    if (unitSystem === 'imperial') {
        const parsed = parseFeetInches(raw);
        return parsed.ok ? parsed.metres : null;
    }
    const numeric = parseFiniteDecimal(raw);
    return numeric === null ? null : toSi(numeric, 'm');
}

export function metresToLengthInput(metres: number, unitSystem: UnitSystem): string {
    if (unitSystem === 'metric') {
        return String(Number(fromSi(metres, 'm').toFixed(6)));
    }
    const totalInches = fromSi(metres, 'in');
    let feet = Math.floor(totalInches / 12);
    let inches = Number((totalInches - feet * 12).toFixed(6));
    if (inches >= 12) {
        feet += 1;
        inches = 0;
    }
    return `${feet} ft ${inches} in`;
}

export function convertLengthInput(raw: string, from: UnitSystem, to: UnitSystem): string {
    const metres = inputLengthToMetres(raw.trim(), from);
    return metres === null ? raw : metresToLengthInput(metres, to);
}
