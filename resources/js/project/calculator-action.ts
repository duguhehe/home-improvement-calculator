import type { UnitSystem } from '../calculator/contracts.ts';
import type { CalculatorDefinition } from '../calculator/definition.ts';
import type { CalculatorExecution } from '../calculator/engine.ts';
import type { RawCalculatorInput } from '../calculator/validation.ts';
import {
    compareProjectSnapshots,
    createProjectSnapshot,
    parseProjectSnapshot,
    type ProjectItemSnapshotV1,
} from './snapshot.ts';
import { postJson } from './http.ts';
import { trackProductEvent } from '../calculator/analytics.ts';

type EditState = Readonly<{
    currentSnapshotId: string;
    snapshot: ProjectItemSnapshotV1;
    history: readonly { id: string; calculatedAt: string }[];
}>;
const editStates = new WeakMap<HTMLElement, EditState>();

export function savedInputText(value: unknown, fallback = ''): string {
    return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

export async function initializeProjectEdit(
    root: HTMLElement,
    restore: (snapshot: Pick<ProjectItemSnapshotV1, 'rawInput' | 'unitSystem'>) => void,
): Promise<void> {
    const url = root.dataset.projectEditSnapshotUrl;
    if (!url) return;
    const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error('The saved item is unavailable.');
    const data = (await response.json()) as EditState;
    const snapshot = parseProjectSnapshot(data.snapshot);
    editStates.set(root, { ...data, snapshot });
    restore(snapshot);
    const notice = document.createElement('p');
    notice.className = 'project-caution';
    notice.textContent = `Saved result: ${snapshot.formula.key} v${snapshot.formula.version}, calculated ${snapshot.calculatedAt}. It will not change until you calculate, compare, and confirm replacement. ${data.history.length} snapshot(s) retained.`;
    root.prepend(notice);
}

export function restoreSessionForm(
    root: HTMLElement,
    calculatorKey: string,
    restore: (snapshot: Pick<ProjectItemSnapshotV1, 'rawInput' | 'unitSystem'>) => void,
): void {
    if (root.dataset.projectEditSnapshotUrl) return;
    const saved = sessionStorage.getItem(`calculator-form:${calculatorKey}`);
    if (!saved) return;
    try {
        const data = JSON.parse(saved) as { rawInput: RawCalculatorInput; unitSystem: UnitSystem };
        restore({ rawInput: data.rawInput, unitSystem: data.unitSystem });
    } catch {
        sessionStorage.removeItem(`calculator-form:${calculatorKey}`);
    }
}

export function appendProjectResultAction(
    root: HTMLElement,
    resultHost: HTMLElement,
    definition: CalculatorDefinition,
    rawInput: RawCalculatorInput,
    unitSystem: UnitSystem,
    execution: CalculatorExecution,
): void {
    if (!execution.result.ok) return;
    const generation = String(Number(resultHost.dataset.projectActionGeneration ?? '0') + 1);
    resultHost.dataset.projectActionGeneration = generation;
    requestAnimationFrame(() => {
        window.setTimeout(() => {
            if (!resultHost.isConnected || resultHost.dataset.projectActionGeneration !== generation) return;
            mountProjectResultAction(root, resultHost, definition, rawInput, unitSystem, execution);
        }, 0);
    });
}

function mountProjectResultAction(
    root: HTMLElement,
    resultHost: HTMLElement,
    definition: CalculatorDefinition,
    rawInput: RawCalculatorInput,
    unitSystem: UnitSystem,
    execution: CalculatorExecution,
): void {
    if (!execution.result.ok) return;
    const snapshot = createProjectSnapshot(definition, rawInput, unitSystem, execution, {
        schemaVersion: root.dataset.manifestSchema ?? '',
        digest: root.dataset.manifestDigest ?? '',
    });
    sessionStorage.setItem(`calculator-form:${definition.key}`, JSON.stringify({ rawInput, unitSystem }));
    const section = document.createElement('section');
    section.className = 'calculator-result-section project-action';
    const heading = document.createElement('h3');
    heading.textContent = root.dataset.projectEditConfirmUrl
        ? 'Compare and replace saved result'
        : 'Add this result to a project';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    section.append(heading, status);
    resultHost.append(section);

    const edit = editStates.get(root);
    if (root.dataset.projectEditConfirmUrl) {
        if (!edit) {
            status.textContent = 'Saved snapshot is still loading. Calculate again after it appears.';
            return;
        }
        const prior = edit.snapshot;
        const changedVersion =
            prior.definition.version !== snapshot.definition.version ||
            prior.formula.version !== snapshot.formula.version ||
            prior.manifest.digest !== snapshot.manifest.digest ||
            JSON.stringify(prior.result.provenance.rules) !== JSON.stringify(snapshot.result.provenance.rules) ||
            JSON.stringify(prior.result.provenance.materials) !== JSON.stringify(snapshot.result.provenance.materials);
        const warning = document.createElement('p');
        warning.textContent = changedVersion
            ? 'Calculated with an earlier version. Review every changed result before replacing it.'
            : 'Review old and candidate values before replacing the saved snapshot.';
        section.append(warning);
        const list = document.createElement('dl');
        for (const difference of compareProjectSnapshots(prior, snapshot)) {
            const term = document.createElement('dt');
            term.textContent = difference.label;
            const value = document.createElement('dd');
            value.textContent = `${difference.beforeDisplay} → ${difference.afterDisplay}`;
            list.append(term, value);
        }
        section.append(list);
        const button = document.createElement('button');
        button.className = 'button';
        button.type = 'button';
        button.textContent = 'Confirm and save new snapshot';
        section.append(button);
        const requestId = crypto.randomUUID();
        button.addEventListener('click', () => {
            button.disabled = true;
            void postJson<{ projectUrl: string }>(root.dataset.projectEditConfirmUrl ?? '', {
                previous_snapshot_id: edit.currentSnapshotId,
                request_id: requestId,
                confirmation: 'replace_snapshot',
                snapshot,
            })
                .then(({ projectUrl }) => {
                    window.location.href = projectUrl;
                })
                .catch((error: unknown) => {
                    status.textContent = String(error);
                    button.disabled = false;
                });
        });
        return;
    }

    const label = document.createElement('label');
    label.textContent = 'Choose a project';
    const select = document.createElement('select');
    select.className = 'calculator-control';
    select.id = `project-choice-${definition.key}`;
    label.htmlFor = select.id;
    const newOption = document.createElement('option');
    newOption.value = '';
    newOption.textContent = 'Create a new project';
    select.append(newOption);
    section.append(label, select);
    const nameLabel = document.createElement('label');
    nameLabel.textContent = 'New project name';
    const name = document.createElement('input');
    name.className = 'calculator-control';
    name.id = `project-new-name-${definition.key}`;
    name.maxLength = 120;
    nameLabel.htmlFor = name.id;
    nameLabel.append(name);
    section.append(nameLabel);
    const button = document.createElement('button');
    button.className = 'button';
    button.type = 'button';
    button.textContent = 'Add to Project';
    section.append(button);
    void fetch(root.dataset.projectChoicesUrl ?? '', { credentials: 'same-origin', cache: 'no-store' })
        .then((response) => response.json())
        .then((data: { projects: readonly { id: string; name: string }[] }) => {
            data.projects.forEach((project) => {
                const option = document.createElement('option');
                option.value = project.id;
                option.textContent = project.name;
                select.append(option);
            });
            if (data.projects[0]) select.value = data.projects[0].id;
            nameLabel.hidden = select.value !== '';
        })
        .catch(() => {
            status.textContent = 'Project list is unavailable. You can still use the calculator.';
        });
    select.addEventListener('change', () => {
        nameLabel.hidden = select.value !== '';
    });
    const requestId = crypto.randomUUID();
    button.addEventListener('click', () => {
        button.disabled = true;
        const makeProject = select.value
            ? Promise.resolve(select.value)
            : postJson<{ projectId: string }>(root.dataset.projectCreateUrl ?? '', {
                  name: name.value.trim(),
                  unit_system: unitSystem,
              }).then((created) => created.projectId);
        void makeProject
            .then((projectId) =>
                postJson<{ projectUrl: string }>(`/projects/${encodeURIComponent(projectId)}/items`, {
                    calculator_key: definition.key,
                    name: definition.title,
                    request_id: requestId,
                    snapshot,
                }),
            )
            .then(({ projectUrl }) => {
                trackProductEvent({
                    name: 'project_item_added',
                    calculatorKey: definition.key,
                    payload: { pageCategory: 'calculator' },
                });
                window.location.href = projectUrl;
            })
            .catch((error: unknown) => {
                status.textContent = String(error);
                button.disabled = false;
            });
    });
}
