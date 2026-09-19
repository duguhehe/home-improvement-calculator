import { describe, expect, it } from 'vitest';

import {
    BELGARD_BASE_REFERENCE_REF,
    BELGARD_BEDDING_REFERENCE_REF,
    createCustomPaverLayerRule,
    getPaverLayerRule,
    PAVER_LAYER_RULE_SCHEMA_VERSION,
    PAVER_LAYER_RULE_SEEDS,
    paverLayerRuleProvenance,
    validatePaverLayerRule,
} from '../../resources/js/calculator/rules/paver-layers.ts';

describe('versioned paver layer rules', () => {
    it('validates every published seed before use', () => {
        expect(PAVER_LAYER_RULE_SEEDS).toHaveLength(2);
        for (const seed of PAVER_LAYER_RULE_SEEDS) expect(validatePaverLayerRule(seed).ok).toBe(true);
    });

    it('resolves sourced base and bedding references with provenance', () => {
        const base = getPaverLayerRule(BELGARD_BASE_REFERENCE_REF.key, BELGARD_BASE_REFERENCE_REF.version);
        const bedding = getPaverLayerRule(BELGARD_BEDDING_REFERENCE_REF.key, BELGARD_BEDDING_REFERENCE_REF.version);
        expect(base.compactedDepth).toMatchObject({ kind: 'range', minimumMetres: 0.1016, maximumMetres: 0.1524 });
        expect(bedding.compactedDepth).toMatchObject({ kind: 'minimum', minimumMetres: 0.0254 });
        expect(paverLayerRuleProvenance(base)).toMatchObject({ publisher: 'Belgard', retrievedDate: '2026-09-18' });
    });

    it('rejects an unknown schema version', () => {
        const seed = PAVER_LAYER_RULE_SEEDS[0] as Record<string, unknown>;
        expect(validatePaverLayerRule({ ...seed, schemaVersion: '2.0.0' })).toMatchObject({ ok: false });
    });

    it('rejects published rules without source URL or retrieval date', () => {
        const seed = PAVER_LAYER_RULE_SEEDS[0] as Record<string, unknown>;
        expect(validatePaverLayerRule({ ...seed, source: { publisher: 'Belgard' } })).toMatchObject({ ok: false });
    });

    it('rejects invalid depth ranges', () => {
        const seed = PAVER_LAYER_RULE_SEEDS[0] as Record<string, unknown>;
        expect(
            validatePaverLayerRule({
                ...seed,
                compactedDepth: { kind: 'range', minimumMetres: 0.2, maximumMetres: 0.1, citedUnit: 'invalid' },
            }).ok,
        ).toBe(false);
    });

    it('creates separately identified custom base and bedding rules', () => {
        const base = createCustomPaverLayerRule('aggregate_base', 'driveway', 0.2);
        const bedding = createCustomPaverLayerRule('bedding_layer', 'driveway', 0.03);
        expect(base.key).not.toBe(bedding.key);
        expect(base.source.sourceType).toBe('user_input');
        expect(bedding.schemaVersion).toBe(PAVER_LAYER_RULE_SCHEMA_VERSION);
    });

    it('does not encode a loose-volume multiplier or density in reference rules', () => {
        for (const seed of PAVER_LAYER_RULE_SEEDS) {
            expect(JSON.stringify(seed)).not.toMatch(/looseVolumeMultiplier|bulkDensity|proctor/i);
        }
    });
});
