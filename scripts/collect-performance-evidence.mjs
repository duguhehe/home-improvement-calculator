import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { clearTimeout, setTimeout } from 'node:timers';
import { URL } from 'node:url';

const browserPath =
    process.env.CHROME_PATH ??
    (process.env.ProgramFiles
        ? path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe')
        : '');
const disabledBaseUrl = process.env.PERF_DISABLED_BASE_URL ?? 'http://127.0.0.1:8020';
const mockBaseUrl = process.env.PERF_MOCK_BASE_URL ?? 'http://127.0.0.1:8021';
const runsPerScenario = Number(process.env.PERF_RUNS ?? '5');
const outputPath = process.env.PERF_OUTPUT ?? 'docs/evidence/stage-10-performance-results.json';
const debuggingPort = Number(process.env.PERF_DEBUG_PORT ?? '9333');
const requestedScenarios = new Set(
    (process.env.PERF_SCENARIOS ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
);

if (!Number.isInteger(runsPerScenario) || runsPerScenario < 3 || runsPerScenario > 10) {
    throw new Error('PERF_RUNS must be an integer from 3 through 10.');
}
if (!browserPath) throw new Error('Set CHROME_PATH when the operating system does not expose ProgramFiles.');

const labProfile = Object.freeze({
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 2,
    mobile: true,
    cpuSlowdown: 4,
    downstreamBitsPerSecond: 1_600_000,
    upstreamBitsPerSecond: 750_000,
    latencyMs: 150,
    cache: 'cold',
    runsPerScenario,
    aggregation: 'median and nearest-rank lab p75',
});

const representativePages = Object.freeze([
    { key: 'launch_home', label: 'Launch home', path: '/', category: 'home' },
    { key: 'fence_hub', label: 'Fence category hub', path: '/fence/', category: 'hub' },
    {
        key: 'fence_measurement_guide',
        label: 'Fence measurement guide',
        path: '/guides/how-to-measure-a-fence-project/',
        category: 'guide',
    },
    {
        key: 'fence_post_spacing',
        label: 'Fence Post Spacing',
        path: '/fence/fence-post-spacing-calculator/',
        category: 'calculator',
        coreCalculator: true,
    },
    {
        key: 'flooring_box',
        label: 'Flooring Box',
        path: '/flooring/flooring-box-calculator/',
        category: 'calculator',
        coreCalculator: true,
    },
    {
        key: 'drywall_screw',
        label: 'Drywall Screw',
        path: '/drywall/drywall-screw-calculator/',
        category: 'calculator',
        coreCalculator: true,
    },
    {
        key: 'paver_base',
        label: 'Paver Base',
        path: '/pavers/paver-base-calculator/',
        category: 'calculator',
        coreCalculator: true,
    },
    {
        key: 'flooring_waste',
        label: 'Flooring Waste',
        path: '/flooring/flooring-waste-calculator/',
        category: 'calculator',
        interact: true,
    },
    { key: 'project_index', label: 'Project index', path: '/projects/', category: 'project' },
]);

const allScenarios = [
    ...representativePages.map((page) => ({ ...page, state: 'disabled', baseUrl: disabledBaseUrl })),
    ...representativePages
        .filter((page) => page.coreCalculator)
        .map((page) => ({ ...page, state: 'mock', baseUrl: mockBaseUrl, interact: false })),
];
const scenarios = allScenarios.filter(
    (scenario) => requestedScenarios.size === 0 || requestedScenarios.has(`${scenario.key}:${scenario.state}`),
);
if (scenarios.length === 0) throw new Error('PERF_SCENARIOS did not match a configured scenario.');

class CdpClient {
    constructor(url) {
        this.nextId = 1;
        this.pending = new Map();
        this.listeners = new Map();
        this.socket = new globalThis.WebSocket(url);
    }

    async connect() {
        await new Promise((resolve, reject) => {
            this.socket.addEventListener('open', resolve, { once: true });
            this.socket.addEventListener('error', reject, { once: true });
        });
        this.socket.addEventListener('message', (event) => {
            const message = JSON.parse(String(event.data));
            if (message.id) {
                const pending = this.pending.get(message.id);
                if (!pending) return;
                this.pending.delete(message.id);
                if (message.error) pending.reject(new Error(message.error.message));
                else pending.resolve(message.result ?? {});
                return;
            }
            for (const listener of this.listeners.get(message.method) ?? []) listener(message.params ?? {});
        });
    }

    send(method, params = {}) {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.socket.send(JSON.stringify({ id, method, params }));
        });
    }

    on(method, listener) {
        const listeners = this.listeners.get(method) ?? [];
        listeners.push(listener);
        this.listeners.set(method, listeners);
    }

    once(method, timeoutMs = 30_000) {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error(`Timed out waiting for ${method}.`)), timeoutMs);
            const listener = (params) => {
                clearTimeout(timeout);
                const listeners = this.listeners.get(method) ?? [];
                this.listeners.set(
                    method,
                    listeners.filter((candidate) => candidate !== listener),
                );
                resolve(params);
            };
            this.on(method, listener);
        });
    }

    close() {
        this.socket.close();
    }
}

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForJson(url, timeoutMs = 20_000) {
    const deadline = Date.now() + timeoutMs;
    let lastError;
    while (Date.now() < deadline) {
        try {
            const response = await globalThis.fetch(url);
            if (response.ok) return response.json();
        } catch (error) {
            lastError = error;
        }
        await delay(100);
    }
    throw new Error(`Chrome DevTools endpoint did not become ready: ${String(lastError)}`);
}

async function createTarget() {
    const response = await globalThis.fetch(`http://127.0.0.1:${debuggingPort}/json/new?about:blank`, {
        method: 'PUT',
    });
    if (!response.ok) throw new Error(`Could not create a Chrome target: ${response.status}`);
    return response.json();
}

async function evaluate(client, expression, awaitPromise = true) {
    const result = await client.send('Runtime.evaluate', {
        expression,
        awaitPromise,
        returnByValue: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? 'Browser evaluation failed.');
    return result.result?.value;
}

async function waitForCondition(client, expression, timeoutMs = 15_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (await evaluate(client, expression)) return true;
        await delay(50);
    }
    return false;
}

const interactionProfiles = Object.freeze({
    flooring_waste: {
        inputs: [
            ['[name="gross_area"]', '120'],
            ['[name="allowance_percentage"]', '10'],
        ],
        buttonText: 'Calculate estimate',
        resultPattern: 'Flooring quantity',
    },
});

async function performCalculatorInteraction(client, scenario) {
    const profile = interactionProfiles[scenario.key];
    if (!profile) return { ok: false, reason: 'interaction profile unavailable' };
    const ready = await waitForCondition(
        client,
        `Boolean(${profile.inputs.map(([selector]) => `document.querySelector(${JSON.stringify(selector)})`).join(' && ')})`,
    );
    if (!ready) return { ok: false, reason: 'calculator controls did not mount' };

    return evaluate(
        client,
        `(async () => {
            const profile = ${JSON.stringify(profile)};
            const setValue = (selector, value) => {
                const input = document.querySelector(selector);
                if (!(input instanceof HTMLInputElement)) return false;
                input.value = value;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                return true;
            };
            for (const [selector, value] of profile.inputs) {
                if (!setValue(selector, value)) return { ok: false, reason: selector + ' unavailable' };
            }
            const submit = [...document.querySelectorAll('button')].find(
                (candidate) => candidate.textContent?.trim() === profile.buttonText,
            );
            if (!(submit instanceof HTMLButtonElement)) return { ok: false, reason: 'calculate button unavailable' };
            submit.scrollIntoView({ block: 'center', inline: 'nearest' });
            await new Promise((resolve) => requestAnimationFrame(resolve));
            const result = document.querySelector('.calculator-result');
            if (!(result instanceof HTMLElement)) return { ok: false, reason: 'result region unavailable' };
            let resultUpdatedAt = null;
            const observer = new MutationObserver(() => {
                if (!result.hidden && result.textContent?.trim() && resultUpdatedAt === null) {
                    resultUpdatedAt = performance.now();
                }
            });
            observer.observe(result, { attributes: true, childList: true, subtree: true });
            const startedAt = performance.now();
            submit.click();
            const deadline = performance.now() + 5000;
            while ((result.hidden || !result.textContent?.trim()) && performance.now() < deadline) {
                await new Promise((resolve) => requestAnimationFrame(resolve));
            }
            const resultUpdateMs = (resultUpdatedAt ?? performance.now()) - startedAt;
            await new Promise((resolve) => requestAnimationFrame(resolve));
            const nextPaintMs = performance.now() - startedAt;
            observer.disconnect();
            const eventTimingMs = globalThis.__stage10Performance?.eventMax ?? 0;
            return {
                ok: !result.hidden && new RegExp(profile.resultPattern, 'i').test(result.textContent ?? ''),
                resultUpdateMs,
                nextPaintMs,
                eventTimingMs,
                proxyMs: Math.max(nextPaintMs, eventTimingMs),
            };
        })()`,
    );
}

async function runPage(browserVersion, scenario, runNumber) {
    const target = await createTarget();
    const client = new CdpClient(target.webSocketDebuggerUrl);
    await client.connect();

    const requests = new Map();
    const consoleIssues = [];
    let mainDocumentStatus = 0;
    client.on('Network.responseReceived', ({ requestId, response, type }) => {
        requests.set(requestId, { url: response.url, type, mimeType: response.mimeType, bytes: 0 });
        if (type === 'Document') mainDocumentStatus = response.status;
    });
    client.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
        const request = requests.get(requestId);
        if (request) request.bytes = encodedDataLength;
    });
    client.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
        consoleIssues.push({ level: 'error', text: exceptionDetails.text ?? 'uncaught exception' });
    });
    client.on('Runtime.consoleAPICalled', ({ type, args }) => {
        if (type === 'error' || type === 'warning') {
            consoleIssues.push({ level: type, text: args.map((arg) => arg.value ?? arg.description ?? '').join(' ') });
        }
    });
    client.on('Log.entryAdded', ({ entry }) => {
        if (entry.level === 'error' || entry.level === 'warning') {
            consoleIssues.push({ level: entry.level, text: entry.text });
        }
    });

    try {
        await Promise.all([
            client.send('Page.enable'),
            client.send('Runtime.enable'),
            client.send('Network.enable'),
            client.send('Log.enable'),
            client.send('Performance.enable'),
        ]);
        await client.send('Network.clearBrowserCache');
        await client.send('Network.setCacheDisabled', { cacheDisabled: true });
        await client.send('Network.emulateNetworkConditions', {
            offline: false,
            latency: labProfile.latencyMs,
            downloadThroughput: labProfile.downstreamBitsPerSecond / 8,
            uploadThroughput: labProfile.upstreamBitsPerSecond / 8,
            connectionType: 'cellular4g',
        });
        await client.send('Emulation.setCPUThrottlingRate', { rate: labProfile.cpuSlowdown });
        await client.send('Emulation.setDeviceMetricsOverride', {
            width: labProfile.viewport.width,
            height: labProfile.viewport.height,
            deviceScaleFactor: labProfile.deviceScaleFactor,
            mobile: labProfile.mobile,
            screenWidth: labProfile.viewport.width,
            screenHeight: labProfile.viewport.height,
        });
        await client.send('Page.addScriptToEvaluateOnNewDocument', {
            source: `
                globalThis.__stage10Performance = { lcp: 0, cls: 0, eventMax: 0 };
                try {
                    new PerformanceObserver((list) => {
                        for (const entry of list.getEntries()) globalThis.__stage10Performance.lcp = entry.startTime;
                    }).observe({ type: 'largest-contentful-paint', buffered: true });
                } catch {}
                try {
                    new PerformanceObserver((list) => {
                        for (const entry of list.getEntries()) {
                            if (!entry.hadRecentInput) globalThis.__stage10Performance.cls += entry.value;
                        }
                    }).observe({ type: 'layout-shift', buffered: true });
                } catch {}
                try {
                    new PerformanceObserver((list) => {
                        for (const entry of list.getEntries()) {
                            globalThis.__stage10Performance.eventMax = Math.max(
                                globalThis.__stage10Performance.eventMax,
                                entry.duration ?? 0,
                            );
                        }
                    }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
                } catch {}
                if (location.port === '8021') {
                    localStorage.setItem('calculator_consent_v1', JSON.stringify({
                        policyVersion: '1.0.0',
                        analytics: true,
                        advertising: true,
                        updatedAt: new Date().toISOString(),
                    }));
                }
            `,
        });

        const loaded = client.once('Page.loadEventFired');
        const url = `${scenario.baseUrl}${scenario.path}`;
        await client.send('Page.navigate', { url });
        await loaded;
        if (scenario.category === 'calculator') {
            await waitForCondition(
                client,
                `Boolean(document.querySelector('[data-calculator-key] button[type="submit"]'))`,
                10_000,
            );
        }
        await delay(1_000);

        const pageMetrics = await evaluate(
            client,
            `(async () => {
                await document.fonts.ready;
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                const navigation = performance.getEntriesByType('navigation')[0];
                const root = document.querySelector('[data-consent-root]');
                const calculatorRoot = document.querySelector('[data-calculator-key]');
                return {
                    lcpMs: globalThis.__stage10Performance?.lcp ?? 0,
                    cls: globalThis.__stage10Performance?.cls ?? 0,
                    loadMs: navigation?.loadEventEnd ?? 0,
                    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
                    calculatorReady: !calculatorRoot || Boolean(calculatorRoot.querySelector('button[type="submit"]')),
                    adSlotsVisible: [...document.querySelectorAll('[data-ad-slot]')].filter((element) => !element.hidden).length,
                    analyticsMode: root?.getAttribute('data-analytics-mode') ?? 'none',
                    killSwitch: root?.getAttribute('data-kill-switch') ?? 'none',
                    advertisingConsent: root?.getAttribute('data-advertising-consent') ?? 'none',
                    viewport: { width: window.innerWidth, height: window.innerHeight, devicePixelRatio },
                };
            })()`,
        );

        const interaction = scenario.interact ? await performCalculatorInteraction(client, scenario) : null;
        await delay(200);

        const requestList = [...requests.values()].filter((request) => /^https?:/.test(request.url));
        const ownHosts = new Set([new URL(disabledBaseUrl).host, new URL(mockBaseUrl).host]);
        const resourceBytes = requestList.reduce((sum, request) => sum + request.bytes, 0);
        const javascriptRequests = requestList.filter(
            (request) => request.type === 'Script' || request.mimeType.includes('javascript'),
        ).length;
        const cssRequests = requestList.filter(
            (request) => request.type === 'Stylesheet' || request.mimeType === 'text/css',
        ).length;
        const thirdPartyRequests = requestList.filter((request) => !ownHosts.has(new URL(request.url).host)).length;

        return {
            browserVersion,
            scenario: `${scenario.key}:${scenario.state}`,
            pageKey: scenario.key,
            pageLabel: scenario.label,
            category: scenario.category,
            featureState: scenario.state,
            run: runNumber,
            url,
            status: mainDocumentStatus,
            ...pageMetrics,
            resourceBytes,
            totalRequests: requestList.length,
            javascriptRequests,
            cssRequests,
            thirdPartyRequests,
            consoleErrors: consoleIssues.filter((issue) => issue.level === 'error').length,
            consoleWarnings: consoleIssues.filter((issue) => issue.level === 'warning').length,
            consoleIssues,
            interaction,
        };
    } finally {
        await client.send('Page.close').catch(() => {});
        client.close();
    }
}

function nearestRank(values, percentile) {
    const sorted = [...values].sort((left, right) => left - right);
    return sorted[Math.max(0, Math.ceil(percentile * sorted.length) - 1)];
}

function round(value, digits = 2) {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
}

function aggregate(results) {
    const groups = Map.groupBy(results, (result) => result.scenario);
    return [...groups.entries()].map(([scenario, runs]) => {
        const metrics = (key) => runs.map((run) => run[key]);
        const interactions = runs.map((run) => run.interaction).filter(Boolean);
        return {
            scenario,
            pageKey: runs[0].pageKey,
            pageLabel: runs[0].pageLabel,
            featureState: runs[0].featureState,
            runs: runs.length,
            lcpMs: {
                median: round(nearestRank(metrics('lcpMs'), 0.5)),
                labP75: round(nearestRank(metrics('lcpMs'), 0.75)),
            },
            cls: {
                median: round(nearestRank(metrics('cls'), 0.5), 4),
                labP75: round(nearestRank(metrics('cls'), 0.75), 4),
            },
            resourceBytes: {
                median: nearestRank(metrics('resourceBytes'), 0.5),
                labP75: nearestRank(metrics('resourceBytes'), 0.75),
            },
            javascriptRequests: Math.max(...metrics('javascriptRequests')),
            cssRequests: Math.max(...metrics('cssRequests')),
            thirdPartyRequests: Math.max(...metrics('thirdPartyRequests')),
            consoleErrors: runs.reduce((sum, run) => sum + run.consoleErrors, 0),
            consoleWarnings: runs.reduce((sum, run) => sum + run.consoleWarnings, 0),
            horizontalOverflowRuns: runs.filter((run) => run.horizontalOverflow).length,
            calculatorReadyRuns: runs.filter((run) => run.calculatorReady).length,
            interaction:
                interactions.length > 0
                    ? {
                          successfulRuns: interactions.filter((interaction) => interaction.ok).length,
                          resultUpdateMs: {
                              median: round(
                                  nearestRank(
                                      interactions.map((item) => item.resultUpdateMs),
                                      0.5,
                                  ),
                              ),
                              labP75: round(
                                  nearestRank(
                                      interactions.map((item) => item.resultUpdateMs),
                                      0.75,
                                  ),
                              ),
                          },
                          nextPaintMs: {
                              median: round(
                                  nearestRank(
                                      interactions.map((item) => item.nextPaintMs),
                                      0.5,
                                  ),
                              ),
                              labP75: round(
                                  nearestRank(
                                      interactions.map((item) => item.nextPaintMs),
                                      0.75,
                                  ),
                              ),
                          },
                          eventTimingMs: {
                              median: round(
                                  nearestRank(
                                      interactions.map((item) => item.eventTimingMs),
                                      0.5,
                                  ),
                              ),
                              labP75: round(
                                  nearestRank(
                                      interactions.map((item) => item.eventTimingMs),
                                      0.75,
                                  ),
                              ),
                          },
                          proxyMs: {
                              median: round(
                                  nearestRank(
                                      interactions.map((item) => item.proxyMs),
                                      0.5,
                                  ),
                              ),
                              labP75: round(
                                  nearestRank(
                                      interactions.map((item) => item.proxyMs),
                                      0.75,
                                  ),
                              ),
                          },
                      }
                    : null,
        };
    });
}

async function withIsolatedBrowser(callback) {
    const userDataDirectory = await mkdtemp(path.join(tmpdir(), 'calculator-stage-10-perf-'));
    const chrome = spawn(
        browserPath,
        [
            '--headless=new',
            `--remote-debugging-port=${debuggingPort}`,
            `--user-data-dir=${userDataDirectory}`,
            '--disable-background-networking',
            '--disable-component-update',
            '--disable-default-apps',
            '--disable-extensions',
            '--disable-sync',
            '--metrics-recording-only',
            '--no-first-run',
            '--no-default-browser-check',
            '--hide-scrollbars',
            '--mute-audio',
            'about:blank',
        ],
        { stdio: 'ignore' },
    );

    try {
        const version = await waitForJson(`http://127.0.0.1:${debuggingPort}/json/version`);
        return await callback(version.Browser);
    } finally {
        chrome.kill();
        if (chrome.exitCode === null) {
            await Promise.race([once(chrome, 'exit'), delay(5_000)]);
        }
        for (let attempt = 1; attempt <= 5; attempt += 1) {
            try {
                await rm(userDataDirectory, { recursive: true, force: true });
                break;
            } catch (error) {
                if (attempt === 5) {
                    process.stderr.write(`Could not remove temporary Chrome profile: ${String(error)}\n`);
                    break;
                }
                await delay(attempt * 200);
            }
        }
    }
}

const results = [];
let browserVersion = '';
for (const scenario of scenarios) {
    await withIsolatedBrowser(async (version) => {
        browserVersion = version;
        for (let run = 1; run <= runsPerScenario; run += 1) {
            const result = await runPage(version, scenario, run);
            results.push(result);
            process.stdout.write(
                `${result.scenario} ${run}/${runsPerScenario}: LCP=${round(result.lcpMs)} CLS=${round(result.cls, 4)} bytes=${result.resourceBytes}\n`,
            );
        }
    });
}

const report = {
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    browser: browserVersion,
    tool: 'Chrome DevTools Protocol via Node.js built-ins',
    profile: labProfile,
    featureStates: {
        disabled: 'analytics, affiliate, ads, and ingestion disabled; global kill switch on',
        mock: 'local analytics/ad mocks enabled; consent pre-granted; no production provider or external request',
    },
    cachePolicy:
        'Each scenario uses a fresh temporary browser profile and process; network cache is cleared and disabled before every page run.',
    results,
    summary: aggregate(results),
    caveats: [
        'This is controlled local lab evidence, not production RUM or field Core Web Vitals.',
        'Event Timing is reported as a lab interaction proxy; real INP is not verified.',
        'The local server and loopback transport remain local even though CDP applies the specified latency and throughput.',
    ],
};
await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
process.stdout.write(`Wrote ${outputPath}\n`);
