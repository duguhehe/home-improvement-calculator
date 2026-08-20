export type CalculatorAnalyticsEvent = Readonly<{
    name: string;
    calculatorKey: string;
    payload?: Readonly<Record<string, string | number | boolean>>;
}>;

export interface CalculatorAnalyticsAdapter {
    readonly enabled: boolean;
    track(event: CalculatorAnalyticsEvent): void;
}

export class DisabledCalculatorAnalyticsAdapter implements CalculatorAnalyticsAdapter {
    public readonly enabled = false;

    public track(): void {
        // Stage 2 provides the adapter boundary only. No analytics provider is enabled.
    }
}

export const DISABLED_CALCULATOR_ANALYTICS = new DisabledCalculatorAnalyticsAdapter();

export function trackAllowedCalculatorEvent(
    adapter: CalculatorAnalyticsAdapter,
    allowlist: readonly string[],
    event: CalculatorAnalyticsEvent,
): void {
    if (adapter.enabled && allowlist.includes(event.name)) {
        adapter.track(event);
    }
}
