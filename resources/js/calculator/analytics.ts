import dictionaryJson from '../../data/analytics-event-dictionary.json' with { type: 'json' };

export type AnalyticsPrimitive = string | number | boolean | readonly string[];
export type AnalyticsPayload = Readonly<Record<string, AnalyticsPrimitive>>;

export type CalculatorAnalyticsEvent = Readonly<{
    name: string;
    schemaVersion?: string;
    calculatorKey?: string;
    payload?: AnalyticsPayload;
}>;

export type ValidatedAnalyticsEvent = Readonly<{
    eventKey: string;
    schemaVersion: string;
    payload: AnalyticsPayload;
}>;

export interface CalculatorAnalyticsAdapter {
    readonly enabled: boolean;
    track(event: CalculatorAnalyticsEvent): void;
}

export type ConsentState = Readonly<{
    policyVersion: string;
    analytics: boolean;
    advertising: boolean;
    updatedAt: string;
}>;

export interface ConsentStore {
    current(): ConsentState | null;
    save(state: ConsentState): void;
    clearNonessentialState(): void;
}

type DictionaryEvent = Readonly<{
    schemaVersion: string;
    purpose: string;
    allowedFields: readonly string[];
    requiredFields: readonly string[];
    consentCategory: 'analytics';
    retentionClassification: 'aggregate_90_days';
    ownership: string;
    samplingRate: number;
}>;

type AnalyticsDictionary = Readonly<{
    dictionaryVersion: string;
    maxPayloadBytes: number;
    forbiddenFields: readonly string[];
    fieldTypes: Readonly<Record<string, string>>;
    events: Readonly<Record<string, DictionaryEvent>>;
}>;

const DICTIONARY = dictionaryJson as AnalyticsDictionary;
const STABLE_KEY = /^[a-z0-9][a-z0-9_.-]*$/;
const SEMANTIC_VERSION = /^\d+\.\d+\.\d+$/;

function byteLength(value: unknown): number {
    return new TextEncoder().encode(JSON.stringify(value)).length;
}

function isStableKey(value: unknown): value is string {
    return typeof value === 'string' && value.length <= 120 && STABLE_KEY.test(value);
}

function validField(type: string | undefined, value: AnalyticsPrimitive): boolean {
    switch (type) {
        case 'stable_key':
            return isStableKey(value);
        case 'semantic_version':
            return typeof value === 'string' && SEMANTIC_VERSION.test(value);
        case 'unit_system':
            return value === 'imperial' || value === 'metric';
        case 'stable_key_array':
            return Array.isArray(value) && value.length <= 20 && value.every(isStableKey);
        case 'referrer_group':
            return ['direct', 'internal', 'search', 'social', 'other'].includes(String(value));
        case 'performance_bucket':
            return ['fast', 'needs_improvement', 'slow', 'unknown'].includes(String(value));
        default:
            return false;
    }
}

function eventDefinition(eventKey: string): DictionaryEvent {
    const definition = DICTIONARY.events[eventKey];
    if (!definition) throw new Error('Unknown analytics event key.');
    return definition;
}

export function validateAnalyticsEvent(event: CalculatorAnalyticsEvent): ValidatedAnalyticsEvent {
    const definition = eventDefinition(event.name);
    if (event.schemaVersion !== undefined && event.schemaVersion !== definition.schemaVersion) {
        throw new Error('Analytics event schema version mismatch.');
    }
    const payload: Record<string, AnalyticsPrimitive> = { ...(event.payload ?? {}) };
    if (event.calculatorKey !== undefined) payload.calculatorKey = event.calculatorKey;
    if (byteLength(payload) > DICTIONARY.maxPayloadBytes)
        throw new Error('Analytics event payload exceeds the size limit.');
    const forbidden = new Set(DICTIONARY.forbiddenFields.map((field) => field.toLowerCase()));
    for (const [field, value] of Object.entries(payload)) {
        if (forbidden.has(field.toLowerCase())) throw new Error('Analytics event payload contains a sensitive field.');
        if (!definition.allowedFields.includes(field))
            throw new Error('Analytics event payload contains an unapproved field.');
        if (!validField(DICTIONARY.fieldTypes[field], value)) throw new Error(`Analytics field ${field} is invalid.`);
    }
    for (const field of definition.requiredFields) {
        if (!(field in payload)) throw new Error(`Analytics event payload is missing ${field}.`);
    }
    return { eventKey: event.name, schemaVersion: definition.schemaVersion, payload };
}

export class DisabledCalculatorAnalyticsAdapter implements CalculatorAnalyticsAdapter {
    public readonly enabled = false;

    public track(event: CalculatorAnalyticsEvent): void {
        void event;
        // Fail-closed default: no validation side effect, storage, cookie, script, or network request.
    }
}

export class MockCalculatorAnalyticsAdapter implements CalculatorAnalyticsAdapter {
    public readonly enabled = true;
    public readonly events: ValidatedAnalyticsEvent[] = [];

    public constructor(private readonly onEvent?: (count: number) => void) {}

    public track(event: CalculatorAnalyticsEvent): void {
        this.events.push(validateAnalyticsEvent(event));
        this.onEvent?.(this.events.length);
    }
}

export class FirstPartyCalculatorAnalyticsAdapter implements CalculatorAnalyticsAdapter {
    public readonly enabled = true;

    public constructor(private readonly endpoint: string) {}

    public track(event: CalculatorAnalyticsEvent): void {
        const validated = validateAnalyticsEvent(event);
        void fetch(this.endpoint, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            keepalive: true,
            referrerPolicy: 'no-referrer',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Analytics-Consent': 'granted',
            },
            body: JSON.stringify(validated),
        }).catch(() => {
            // Analytics is nonessential and must never interrupt the calculator.
        });
    }
}

export class ConsentAwareAnalyticsAdapter implements CalculatorAnalyticsAdapter {
    public readonly enabled: boolean;

    public constructor(
        private readonly delegate: CalculatorAnalyticsAdapter,
        private readonly consent: ConsentStore,
        private readonly killSwitch: boolean,
    ) {
        this.enabled = delegate.enabled && !killSwitch;
    }

    public track(event: CalculatorAnalyticsEvent): void {
        if (!this.enabled || this.killSwitch || this.consent.current()?.analytics !== true) return;
        this.delegate.track(event);
    }
}

export class MemoryConsentStore implements ConsentStore {
    public constructor(private state: ConsentState | null = null) {}

    public current(): ConsentState | null {
        return this.state;
    }

    public save(state: ConsentState): void {
        this.state = state;
    }

    public clearNonessentialState(): void {}
}

class BrowserConsentStore implements ConsentStore {
    public constructor(
        private readonly storageKey: string,
        private readonly policyVersion: string,
    ) {}

    public current(): ConsentState | null {
        try {
            const raw = localStorage.getItem(this.storageKey);
            if (!raw) return null;
            const state = JSON.parse(raw) as Partial<ConsentState>;
            if (
                state.policyVersion !== this.policyVersion ||
                typeof state.analytics !== 'boolean' ||
                typeof state.advertising !== 'boolean' ||
                typeof state.updatedAt !== 'string'
            ) {
                localStorage.removeItem(this.storageKey);
                return null;
            }
            return state as ConsentState;
        } catch {
            return null;
        }
    }

    public save(state: ConsentState): void {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(state));
        } catch {
            // Storage can be unavailable; optional features remain off on the next page load.
        }
    }

    public clearNonessentialState(): void {
        try {
            for (let index = localStorage.length - 1; index >= 0; index -= 1) {
                const key = localStorage.key(index);
                if (key?.startsWith('calculator_analytics_')) localStorage.removeItem(key);
            }
        } catch {
            // No cleanup is needed when storage is unavailable.
        }
    }
}

export const DISABLED_CALCULATOR_ANALYTICS = new DisabledCalculatorAnalyticsAdapter();
let runtimeAdapter: CalculatorAnalyticsAdapter = DISABLED_CALCULATOR_ANALYTICS;

export function getAnalyticsAdapter(): CalculatorAnalyticsAdapter {
    return runtimeAdapter;
}

function pageCategory(): string {
    if (typeof document === 'undefined') return 'public';
    const value = document.body.dataset.pageCategory;
    return value && STABLE_KEY.test(value) ? value : 'public';
}

function enrichEvent(event: CalculatorAnalyticsEvent): CalculatorAnalyticsEvent {
    const definition = eventDefinition(event.name);
    const payload: Record<string, AnalyticsPrimitive> = { ...(event.payload ?? {}) };
    if (definition.allowedFields.includes('pageCategory') && payload.pageCategory === undefined) {
        payload.pageCategory = pageCategory();
    }
    if (
        typeof document !== 'undefined' &&
        event.calculatorKey &&
        definition.allowedFields.includes('formulaVersion') &&
        payload.formulaVersion === undefined
    ) {
        const root = document.querySelector<HTMLElement>(`[data-calculator-key="${event.calculatorKey}"]`);
        if (root?.dataset.formulaVersion) payload.formulaVersion = root.dataset.formulaVersion;
    }
    return { ...event, payload };
}

export function trackAllowedCalculatorEvent(
    adapter: CalculatorAnalyticsAdapter,
    allowlist: readonly string[],
    event: CalculatorAnalyticsEvent,
): void {
    if (adapter.enabled && allowlist.includes(event.name)) adapter.track(enrichEvent(event));
}

export function trackProductEvent(event: CalculatorAnalyticsEvent): void {
    if (runtimeAdapter.enabled) runtimeAdapter.track(enrichEvent(event));
}

function consentState(policyVersion: string, accepted: boolean): ConsentState {
    return {
        policyVersion,
        analytics: accepted,
        advertising: accepted,
        updatedAt: new Date().toISOString(),
    };
}

function syncCommercialModules(root: HTMLElement, store: ConsentStore, killSwitch: boolean): void {
    const allowed = !killSwitch && store.current()?.advertising === true;
    document.querySelectorAll<HTMLElement>('[data-affiliate-module], [data-ad-slot]').forEach((module) => {
        module.hidden = !allowed;
    });
    root.dataset.advertisingConsent = allowed ? 'granted' : 'denied';
}

function mountConsentControl(root: HTMLElement, store: ConsentStore, policyVersion: string, killSwitch: boolean): void {
    const panel = root.querySelector<HTMLElement>('[data-consent-panel]');
    const manage = root.querySelector<HTMLButtonElement>('[data-consent-manage]');
    const accept = root.querySelector<HTMLButtonElement>('[data-consent-accept]');
    const reject = root.querySelector<HTMLButtonElement>('[data-consent-reject]');
    if (!panel || !manage || !accept || !reject) return;
    const active = root.dataset.consentActive === 'true' && !killSwitch;
    manage.hidden = !active;
    panel.hidden = !active || store.current() !== null;
    manage.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
    syncCommercialModules(root, store, killSwitch);

    const save = (accepted: boolean): void => {
        store.save(consentState(policyVersion, accepted));
        if (!accepted) store.clearNonessentialState();
        panel.hidden = true;
        manage.setAttribute('aria-expanded', 'false');
        manage.focus();
        syncCommercialModules(root, store, killSwitch);
        document.dispatchEvent(new CustomEvent('calculator:consent-changed'));
    };
    accept.addEventListener('click', () => save(true));
    reject.addEventListener('click', () => save(false));
    manage.addEventListener('click', () => {
        panel.hidden = false;
        manage.setAttribute('aria-expanded', 'true');
        (store.current()?.analytics ? reject : accept).focus();
    });
}

function mountCommercialInteractions(): void {
    document.querySelectorAll<HTMLAnchorElement>('[data-affiliate-link]').forEach((link) => {
        link.addEventListener('click', (event) => {
            const destinationKey = link.dataset.destinationKey;
            const category = link.dataset.pageCategory;
            if (destinationKey && category) {
                trackProductEvent({
                    name: 'affiliate_link_clicked',
                    payload: { destinationKey, pageCategory: category },
                });
            }
            if (link.hasAttribute('data-affiliate-mock')) {
                event.preventDefault();
                const status = link
                    .closest('[data-affiliate-module]')
                    ?.querySelector<HTMLElement>('[data-affiliate-status]');
                if (status) status.textContent = 'Mock commercial click recorded locally; no network request was made.';
            }
        });
    });
}

function mountProductNavigation(): void {
    document.querySelectorAll<HTMLAnchorElement>('[data-product-event][data-product-target-key]').forEach((link) => {
        link.addEventListener('click', () => {
            const eventName = link.dataset.productEvent;
            const targetKey = link.dataset.productTargetKey;
            if (targetKey && (eventName === 'guide_clicked' || eventName === 'related_calculator_clicked')) {
                trackProductEvent({ name: eventName, payload: { targetKey } });
            }
        });
    });
}

type LocalPerformanceEntry = PerformanceEntry & {
    duration?: number;
    hadRecentInput?: boolean;
    value?: number;
};

function mountLocalPerformanceEvidence(root: HTMLElement): void {
    if (root.dataset.performanceEvidence !== 'true' || typeof PerformanceObserver === 'undefined') return;

    const observe = (type: string, update: (entry: LocalPerformanceEntry) => void): void => {
        try {
            const observer = new PerformanceObserver((list) => {
                for (const entry of list.getEntries() as LocalPerformanceEntry[]) update(entry);
            });
            observer.observe({ type, buffered: true, ...(type === 'event' ? { durationThreshold: 16 } : {}) });
        } catch {
            // Browsers may omit individual entry types; evidence remains explicitly unavailable.
        }
    };

    observe('largest-contentful-paint', (entry) => {
        root.dataset.performanceLcpMs = entry.startTime.toFixed(1);
    });
    let cumulativeLayoutShift = 0;
    observe('layout-shift', (entry) => {
        if (!entry.hadRecentInput && typeof entry.value === 'number') cumulativeLayoutShift += entry.value;
        root.dataset.performanceCls = cumulativeLayoutShift.toFixed(4);
    });
    let longestInteraction = 0;
    root.dataset.performanceInteractionMs = '0.0';
    observe('event', (entry) => {
        if (typeof entry.duration === 'number') longestInteraction = Math.max(longestInteraction, entry.duration);
        root.dataset.performanceInteractionMs = longestInteraction.toFixed(1);
    });
}

export function configureAnalyticsAndConsent(): CalculatorAnalyticsAdapter {
    const root = document.querySelector<HTMLElement>('[data-consent-root]');
    if (!root) return runtimeAdapter;
    const policyVersion = root.dataset.policyVersion ?? '1.0.0';
    const store = new BrowserConsentStore(root.dataset.storageKey ?? 'calculator_consent_v1', policyVersion);
    const killSwitch = root.dataset.killSwitch === 'true';
    let delegate: CalculatorAnalyticsAdapter = DISABLED_CALCULATOR_ANALYTICS;
    if (!killSwitch && root.dataset.analyticsMode === 'mock') {
        delegate = new MockCalculatorAnalyticsAdapter((count) => {
            root.dataset.mockEventCount = String(count);
        });
    } else if (!killSwitch && root.dataset.analyticsMode === 'first_party' && root.dataset.analyticsEndpoint) {
        delegate = new FirstPartyCalculatorAnalyticsAdapter(root.dataset.analyticsEndpoint);
    }
    runtimeAdapter = new ConsentAwareAnalyticsAdapter(delegate, store, killSwitch);
    mountLocalPerformanceEvidence(root);
    mountConsentControl(root, store, policyVersion, killSwitch);
    mountCommercialInteractions();
    mountProductNavigation();
    return runtimeAdapter;
}
