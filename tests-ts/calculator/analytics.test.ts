import { describe, expect, it, vi } from 'vitest';

import {
    DISABLED_CALCULATOR_ANALYTICS,
    trackAllowedCalculatorEvent,
    type CalculatorAnalyticsAdapter,
} from '../../resources/js/calculator/analytics.ts';

describe('calculator analytics adapter boundary', () => {
    it('is disabled and side-effect free by default', () => {
        expect(DISABLED_CALCULATOR_ANALYTICS.enabled).toBe(false);
        expect(() =>
            trackAllowedCalculatorEvent(DISABLED_CALCULATOR_ANALYTICS, ['calculator_view'], {
                name: 'calculator_view',
                calculatorKey: 'fence_post_spacing',
            }),
        ).not.toThrow();
    });

    it('only forwards allowlisted events through an explicitly enabled adapter', () => {
        const track = vi.fn();
        const adapter: CalculatorAnalyticsAdapter = { enabled: true, track };
        trackAllowedCalculatorEvent(adapter, ['calculator_view'], {
            name: 'calculation_succeeded',
            calculatorKey: 'fence_post_spacing',
        });
        trackAllowedCalculatorEvent(adapter, ['calculator_view'], {
            name: 'calculator_view',
            calculatorKey: 'fence_post_spacing',
        });

        expect(track).toHaveBeenCalledTimes(1);
        expect(track).toHaveBeenCalledWith(expect.objectContaining({ name: 'calculator_view' }));
    });
});
