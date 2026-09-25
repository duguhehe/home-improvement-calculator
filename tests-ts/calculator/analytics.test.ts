import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    ConsentAwareAnalyticsAdapter,
    DISABLED_CALCULATOR_ANALYTICS,
    FirstPartyCalculatorAnalyticsAdapter,
    MemoryConsentStore,
    MockCalculatorAnalyticsAdapter,
    trackAllowedCalculatorEvent,
    validateAnalyticsEvent,
    type CalculatorAnalyticsAdapter,
    type ConsentState,
} from '../../resources/js/calculator/analytics.ts';

const consent = (analytics: boolean): ConsentState => ({
    policyVersion: '1.0.0',
    analytics,
    advertising: analytics,
    updatedAt: '2026-09-24T00:00:00.000Z',
});

const successEvent = {
    name: 'calculation_succeeded',
    calculatorKey: 'fence_post_spacing',
    payload: { unitSystem: 'imperial' as const },
};

afterEach(() => vi.unstubAllGlobals());

describe('versioned calculator analytics boundary', () => {
    it('is disabled and side-effect free by default', () => {
        const fetch = vi.fn();
        vi.stubGlobal('fetch', fetch);
        expect(DISABLED_CALCULATOR_ANALYTICS.enabled).toBe(false);
        expect(() => DISABLED_CALCULATOR_ANALYTICS.track(successEvent)).not.toThrow();
        expect(fetch).not.toHaveBeenCalled();
    });

    it('only forwards definition-allowlisted events through an enabled adapter', () => {
        const track = vi.fn();
        const adapter: CalculatorAnalyticsAdapter = { enabled: true, track };
        trackAllowedCalculatorEvent(adapter, ['calculator_view'], successEvent);
        trackAllowedCalculatorEvent(adapter, ['calculator_view'], {
            name: 'calculator_view',
            calculatorKey: 'fence_post_spacing',
        });
        expect(track).toHaveBeenCalledTimes(1);
        expect(track).toHaveBeenCalledWith(expect.objectContaining({ name: 'calculator_view' }));
    });

    it('accepts only fields declared by the versioned event schema', () => {
        expect(validateAnalyticsEvent(successEvent)).toEqual(
            expect.objectContaining({ eventKey: 'calculation_succeeded', schemaVersion: '1.0.0' }),
        );
        expect(() =>
            validateAnalyticsEvent({ ...successEvent, payload: { unitSystem: 'imperial', unexpected: 'value' } }),
        ).toThrow(/unapproved field/i);
    });

    it('rejects unknown event keys and schema-version mismatches', () => {
        expect(() => validateAnalyticsEvent({ name: 'unknown_event', payload: {} })).toThrow(/unknown/i);
        expect(() => validateAnalyticsEvent({ ...successEvent, schemaVersion: '2.0.0' })).toThrow(/version mismatch/i);
    });

    it('rejects sensitive fields even when a payload otherwise looks valid', () => {
        expect(() =>
            validateAnalyticsEvent({
                ...successEvent,
                payload: { unitSystem: 'imperial', rawInput: '12 ft' },
            }),
        ).toThrow(/sensitive field/i);
    });

    it('rejects oversized payloads', () => {
        const validationErrorCodes = Array.from({ length: 20 }, (_, index) => `error_${index}_${'x'.repeat(108)}`);
        expect(() =>
            validateAnalyticsEvent({
                name: 'calculation_validation_failed',
                calculatorKey: 'fence_post_spacing',
                payload: { unitSystem: 'imperial', validationErrorCodes },
            }),
        ).toThrow(/size limit/i);
    });

    it('blocks nonessential events when consent is missing or rejected', () => {
        const mock = new MockCalculatorAnalyticsAdapter();
        const missing = new ConsentAwareAnalyticsAdapter(mock, new MemoryConsentStore(), false);
        const rejected = new ConsentAwareAnalyticsAdapter(mock, new MemoryConsentStore(consent(false)), false);
        missing.track(successEvent);
        rejected.track(successEvent);
        expect(mock.events).toHaveLength(0);
    });

    it('forwards allowlisted events after consent and stops immediately after withdrawal', () => {
        const store = new MemoryConsentStore(consent(true));
        const mock = new MockCalculatorAnalyticsAdapter();
        const adapter = new ConsentAwareAnalyticsAdapter(mock, store, false);
        adapter.track(successEvent);
        store.save(consent(false));
        adapter.track(successEvent);
        expect(mock.events).toHaveLength(1);
    });

    it('preserves event order without batching or rewriting the privacy-minimized envelopes', () => {
        const mock = new MockCalculatorAnalyticsAdapter();
        const adapter = new ConsentAwareAnalyticsAdapter(mock, new MemoryConsentStore(consent(true)), false);
        adapter.track({ name: 'calculator_view', calculatorKey: 'fence_post_spacing' });
        adapter.track({
            name: 'calculation_started',
            calculatorKey: 'fence_post_spacing',
            payload: { unitSystem: 'imperial' },
        });
        adapter.track(successEvent);
        expect(mock.events.map((event) => event.eventKey)).toEqual([
            'calculator_view',
            'calculation_started',
            'calculation_succeeded',
        ]);
    });

    it('lets the global kill switch override consent and an enabled mock adapter', () => {
        const mock = new MockCalculatorAnalyticsAdapter();
        const adapter = new ConsentAwareAnalyticsAdapter(mock, new MemoryConsentStore(consent(true)), true);
        adapter.track(successEvent);
        expect(adapter.enabled).toBe(false);
        expect(mock.events).toHaveLength(0);
    });

    it('sends only a validated first-party envelope and no referrer', () => {
        const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
        vi.stubGlobal('fetch', fetch);
        const adapter = new ConsentAwareAnalyticsAdapter(
            new FirstPartyCalculatorAnalyticsAdapter('/analytics/events'),
            new MemoryConsentStore(consent(true)),
            false,
        );
        adapter.track(successEvent);
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch).toHaveBeenCalledWith(
            '/analytics/events',
            expect.objectContaining({ credentials: 'same-origin', referrerPolicy: 'no-referrer' }),
        );
        const options = fetch.mock.calls[0]?.[1] as RequestInit;
        expect(typeof options.body).toBe('string');
        expect(JSON.parse(options.body as string)).toEqual({
            eventKey: 'calculation_succeeded',
            schemaVersion: '1.0.0',
            payload: { calculatorKey: 'fence_post_spacing', unitSystem: 'imperial' },
        });
    });
});
