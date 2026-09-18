import { describe, expect, it } from 'vitest';

import {
    createCustomDrywallFasteningRule,
    DRYWALL_FASTENING_RULE_SEEDS,
    DRYWALL_RULE_SCHEMA_VERSION,
    getDrywallFasteningRule,
    USG_CEILING_RULE_REF,
    USG_WALL_RULE_REF,
    validateDrywallFasteningRule,
} from '../../resources/js/calculator/rules/drywall-fastening.ts';

function copySeed(index = 0): Record<string, unknown> {
    return JSON.parse(JSON.stringify(DRYWALL_FASTENING_RULE_SEEDS[index])) as Record<string, unknown>;
}

describe('versioned drywall fastening rules', () => {
    it('validates every non-executable sourced seed before use', () => {
        expect(DRYWALL_FASTENING_RULE_SEEDS).toHaveLength(2);
        for (const seed of DRYWALL_FASTENING_RULE_SEEDS) {
            expect(validateDrywallFasteningRule(seed)).toMatchObject({ ok: true, errors: [] });
        }
    });

    it('keeps wall and ceiling rules separate with source and version provenance', () => {
        const wall = getDrywallFasteningRule(USG_WALL_RULE_REF.key, USG_WALL_RULE_REF.version);
        const ceiling = getDrywallFasteningRule(USG_CEILING_RULE_REF.key, USG_CEILING_RULE_REF.version);
        expect(wall.installationType).toBe('wall');
        expect(ceiling.installationType).toBe('ceiling');
        expect(wall.fieldSpacingMetres).toBe(0.4064);
        expect(ceiling.fieldSpacingMetres).toBe(0.3048);
        for (const rule of [wall, ceiling]) {
            expect(rule.schemaVersion).toBe(DRYWALL_RULE_SCHEMA_VERSION);
            expect(rule.version).toMatch(/^\d+\.\d+\.\d+$/);
            expect(rule.source.identifier).toBe('usg_j371_rev_9_15');
            expect(rule.source.url).toMatch(/^https:\/\/www\.usg\.com\//);
            expect(rule.source.retrievedDate).toBe('2026-09-14');
            expect(rule.limitations.length).toBeGreaterThan(0);
        }
    });

    it('rejects unknown schema versions and malformed rule versions', () => {
        const schemaMismatch = copySeed();
        schemaMismatch.schemaVersion = '2.0.0';
        expect(validateDrywallFasteningRule(schemaMismatch)).toMatchObject({ ok: false });

        const versionMismatch = copySeed();
        versionMismatch.version = 'latest';
        expect(validateDrywallFasteningRule(versionMismatch)).toMatchObject({ ok: false });
    });

    it('rejects published presets missing source or version provenance', () => {
        const missingSource = copySeed();
        missingSource.source = {};
        const sourceResult = validateDrywallFasteningRule(missingSource);
        expect(sourceResult.ok).toBe(false);
        if (!sourceResult.ok) expect(sourceResult.errors.join(' ')).toContain('source');

        const missingVersion = copySeed();
        delete missingVersion.version;
        expect(validateDrywallFasteningRule(missingVersion)).toMatchObject({ ok: false });

        const wrongSourceType = copySeed();
        (wrongSourceType.source as Record<string, unknown>).sourceType = 'user_input';
        expect(validateDrywallFasteningRule(wrongSourceType)).toMatchObject({ ok: false });

        const noThicknessApplicability = copySeed();
        (noThicknessApplicability.sheetApplicability as Record<string, unknown>).thicknessesInches = [];
        expect(validateDrywallFasteningRule(noThicknessApplicability)).toMatchObject({ ok: false });
    });

    it('validates a custom rule as explicitly user supplied rather than sourced guidance', () => {
        const rule = createCustomDrywallFasteningRule({
            installationType: 'wall',
            framingType: 'steel',
            framingSpacingMetres: 0.4,
            fieldSpacingMetres: 0.3,
            edgeSpacingMetres: 0.2,
            sheetThicknessInches: 0.625,
            layers: 2,
        });
        expect(rule.status).toBe('custom');
        expect(rule.source.sourceType).toBe('user_input');
        expect(rule.source.url).toBeUndefined();
        expect(rule.warning).toContain('Verify');
    });
});
