import type { ProjectItemSnapshotV1 } from './snapshot.ts';
import { parseProjectSnapshot } from './snapshot.ts';
import { consolidateProjectShopping, type MaterialSelection, type ProjectShoppingSource } from './shopping.ts';
import { postJson } from './http.ts';
import { parseMoneyToMinorUnits } from '../calculator/purchasing.ts';
import { trackProductEvent } from '../calculator/analytics.ts';

type SnapshotResponse = Readonly<{ currentSnapshotId: string; snapshot: ProjectItemSnapshotV1 }>;

export function mountProjectPage(): void {
    const root = document.querySelector<HTMLElement>('[data-project-page]');
    if (!root) return;
    const status = root.querySelector<HTMLElement>('[data-project-status]');
    const setStatus = (message: string): void => {
        if (status) status.textContent = message;
    };

    root.addEventListener('click', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const move = target.closest<HTMLButtonElement>('[data-move]');
        if (move) {
            const ids = [...root.querySelectorAll<HTMLElement>('[data-project-item]')].map(
                (item) => item.dataset.projectItem ?? '',
            );
            const index = ids.indexOf(move.dataset.itemId ?? '');
            const other = index + (move.dataset.move === 'up' ? -1 : 1);
            if (index < 0 || other < 0 || other >= ids.length) return;
            [ids[index], ids[other]] = [ids[other] ?? '', ids[index] ?? ''];
            void postJson(root.dataset.reorderUrl ?? '', { item_ids: ids })
                .then(() => window.location.reload())
                .catch((error: unknown) => setStatus(String(error)));
        }
    });

    root.querySelector<HTMLButtonElement>('[data-refresh-shopping]')?.addEventListener('click', () => {
        void refreshShopping(root, setStatus);
    });
    root.querySelector<HTMLButtonElement>('[data-create-share]')?.addEventListener('click', () => {
        void postJson<{ url: string }>(root.dataset.shareUrl ?? '', {})
            .then(({ url }) => {
                trackProductEvent({ name: 'result_shared', payload: { pageCategory: 'project' } });
                const host = root.querySelector<HTMLElement>('[data-share-result]');
                if (!host) return;
                host.replaceChildren();
                const label = document.createElement('label');
                label.textContent = 'Read-only link — copy now; it will not be displayed again';
                const input = document.createElement('input');
                input.className = 'calculator-control';
                input.readOnly = true;
                input.value = url;
                label.append(input);
                host.append(label);
                input.focus();
                input.select();
            })
            .catch((error: unknown) => setStatus(String(error)));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-revoke-share]').forEach((button) =>
        button.addEventListener('click', () => {
            if (!window.confirm('Revoke this read-only link immediately?')) return;
            void postJson(button.dataset.revokeUrl ?? '', { confirmation: 'revoke_share' }, 'DELETE')
                .then(() => window.location.reload())
                .catch((error: unknown) => setStatus(String(error)));
        }),
    );
    root.querySelector<HTMLAnchorElement>('[data-print-project]')?.addEventListener('click', () => {
        trackProductEvent({ name: 'result_printed', payload: { pageCategory: 'project' } });
    });
}

async function refreshShopping(root: HTMLElement, setStatus: (message: string) => void): Promise<void> {
    try {
        const cards = [...root.querySelectorAll<HTMLElement>('[data-project-item]')];
        const storedSelections = JSON.parse(
            document.getElementById('project-source-selections')?.textContent ?? '{}',
        ) as Record<string, Record<string, MaterialSelection>>;
        const sources: ProjectShoppingSource[] = await Promise.all(
            cards.map(async (card) => {
                const response = await fetch(card.dataset.snapshotUrl ?? '', {
                    credentials: 'same-origin',
                    cache: 'no-store',
                });
                if (!response.ok) throw new Error('A saved item cannot be read.');
                const data = (await response.json()) as SnapshotResponse;
                const itemId = card.dataset.projectItem ?? '';
                return {
                    itemId,
                    snapshotId: data.currentSnapshotId,
                    snapshot: parseProjectSnapshot(data.snapshot),
                    selections: storedSelections[itemId] ?? {},
                };
            }),
        );
        const host = root.querySelector<HTMLElement>('[data-shopping-controls]');
        if (!host) return;
        let form = host.querySelector<HTMLFormElement>('[data-shopping-form]');
        if (!form) {
            form = document.createElement('form');
            form.dataset.shoppingForm = '';
            const heading = document.createElement('h3');
            heading.textContent = 'Confirm product compatibility and optional package price';
            form.append(heading);
            for (const source of sources) {
                for (const line of source.snapshot.result.shoppingList) {
                    const fieldset = document.createElement('fieldset');
                    fieldset.dataset.sourceItem = source.itemId;
                    fieldset.dataset.sourceLine = line.key;
                    const legend = document.createElement('legend');
                    legend.textContent = `${line.label} in ${cards.find((card) => card.dataset.projectItem === source.itemId)?.querySelector('h3')?.textContent ?? 'item'}`;
                    fieldset.append(legend);
                    const old = source.selections[line.key] ?? {};
                    for (const [name, label, value] of [
                        ['productIdentity', 'Confirmed product identity (optional)', old.productIdentity ?? ''],
                        ['specification', 'Size and specification (required to combine)', old.specification ?? ''],
                        ['packageType', 'Package type (optional)', old.packageType ?? ''],
                        ['region', 'Region or product variant (optional)', old.region ?? ''],
                        ['pricePerPackage', 'Price per package (optional)', old.pricePerPackage ?? ''],
                        ['currency', 'Currency code with price (optional)', old.currency ?? ''],
                    ] as const) {
                        const id = `shopping-${source.itemId}-${line.key}-${name}`;
                        const controlLabel = document.createElement('label');
                        controlLabel.htmlFor = id;
                        controlLabel.textContent = label;
                        const input = document.createElement('input');
                        input.className = 'calculator-control';
                        input.id = id;
                        input.name = name;
                        input.value = value;
                        input.maxLength = 120;
                        fieldset.append(controlLabel, input);
                    }
                    form.append(fieldset);
                }
            }
            const submit = document.createElement('button');
            submit.className = 'button';
            submit.type = 'submit';
            submit.textContent = 'Save new shopping-list version';
            form.append(submit);
            host.append(form);
        }
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            const feedback = root.querySelector<HTMLElement>('[data-project-status]');
            const showError = (message: string, input?: HTMLInputElement): void => {
                setStatus(message);
                if (feedback) {
                    feedback.setAttribute('role', 'alert');
                    feedback.focus();
                }
                if (input) {
                    input.setAttribute('aria-invalid', 'true');
                    input.setAttribute('aria-describedby', 'project-feedback');
                }
            };
            form.querySelectorAll<HTMLInputElement>('input[aria-invalid]').forEach((input) => {
                input.removeAttribute('aria-invalid');
                input.removeAttribute('aria-describedby');
            });
            for (const fieldset of form.querySelectorAll<HTMLFieldSetElement>('fieldset[data-source-item]')) {
                const itemId = fieldset.dataset.sourceItem ?? '';
                const key = fieldset.dataset.sourceLine ?? '';
                const source = sources.find((candidate) => candidate.itemId === itemId);
                if (!source) continue;
                const values = Object.fromEntries(
                    [...fieldset.querySelectorAll<HTMLInputElement>('input')].map((input) => [
                        input.name,
                        input.value.trim(),
                    ]),
                ) as MaterialSelection;
                if (values.pricePerPackage) {
                    try {
                        parseMoneyToMinorUnits(values.pricePerPackage, values.currency ?? '');
                    } catch (error) {
                        showError(
                            String(error),
                            fieldset.querySelector<HTMLInputElement>('input[name="pricePerPackage"]') ?? undefined,
                        );
                        return;
                    }
                }
                (source.selections as Record<string, MaterialSelection>)[key] = values;
            }
            try {
                const shopping = consolidateProjectShopping(sources, Number(root.dataset.projectRevision));
                void postJson(root.dataset.shoppingUrl ?? '', { shopping })
                    .then(() => window.location.reload())
                    .catch((error: unknown) => showError(String(error)));
            } catch (error) {
                showError(String(error));
            }
        });
        setStatus(`Review ${sources.length} saved item(s), then save the new shopping version.`);
        trackProductEvent({ name: 'shopping_list_viewed', payload: { pageCategory: 'project' } });
    } catch (error) {
        setStatus(String(error));
    }
}
