import type { UnitSystem } from '../contracts.ts';
import { element, fieldError, inputHelp } from './calculator-dom.ts';
import { convertLengthInput } from './length-input.ts';

type AreaValue = Readonly<{ length: string; width: string }>;

function isAreaValue(value: unknown): value is AreaValue {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
    const candidate = value as Record<string, unknown>;
    return typeof candidate.length === 'string' && typeof candidate.width === 'string';
}

export type RectangleAreaBuilderConfig = Readonly<{
    fieldKey: string;
    heading: string;
    description: string;
    itemLabel: string;
    addLabel: string;
    minItems: number;
    maxItems: number;
}>;

export type RectangleAreaBuilder = Readonly<{
    readRaw: (unitSystem: UnitSystem) => readonly Readonly<Record<string, unknown>>[];
    setRaw: (values: unknown) => void;
    convertUnitSystem: (from: UnitSystem, to: UnitSystem) => void;
}>;

function createAreaCard(config: RectangleAreaBuilderConfig, index: number, value: AreaValue): HTMLElement {
    const card = element('article', 'calculator-collection-card');
    card.dataset.areaItem = String(index);
    const header = element('div', 'calculator-collection-header');
    const heading = element('h3');
    heading.textContent = `${config.itemLabel} ${index + 1}`;
    header.append(heading);
    if (index >= config.minItems) {
        const remove = element('button', 'calculator-text-button');
        remove.type = 'button';
        remove.dataset.removeArea = '';
        remove.textContent = `Remove ${config.itemLabel.toLowerCase()}`;
        header.append(remove);
    }
    card.append(header);

    const dimensions = element('div', 'calculator-dimension-grid');
    (['length', 'width'] as const).forEach((dimension) => {
        const id = `${config.fieldKey}-${index}-${dimension}`;
        const field = element('div', 'calculator-field');
        const label = element('label', 'calculator-label');
        label.htmlFor = id;
        label.textContent = dimension === 'length' ? 'Length' : 'Width';
        const help = inputHelp(
            id,
            'Imperial entries must identify feet or inches explicitly; Metric entries use metres.',
        );
        const input = element('input', 'calculator-control');
        input.id = id;
        input.name = `${config.fieldKey}_${index}_${dimension}`;
        input.type = 'text';
        input.inputMode = 'text';
        input.required = true;
        input.value = value[dimension];
        input.placeholder = 'e.g., 12 ft 6 in';
        input.dataset.fieldPath = `${config.fieldKey}.${index}.${dimension}`;
        input.setAttribute('aria-describedby', help.id);
        field.append(label, help, input, fieldError(id));
        dimensions.append(field);
    });
    card.append(dimensions);
    return card;
}

export function mountRectangleAreaBuilder(host: HTMLElement, config: RectangleAreaBuilderConfig): RectangleAreaBuilder {
    const headingRow = element('div', 'calculator-collection-heading');
    const headingCopy = element('div');
    const heading = element('h2');
    heading.id = `${config.fieldKey}-heading`;
    heading.textContent = config.heading;
    const description = element('p', 'calculator-help');
    description.textContent = config.description;
    headingCopy.append(heading, description);
    const add = element('button', 'button calculator-add-button');
    add.type = 'button';
    add.textContent = config.addLabel;
    headingRow.append(headingCopy, add);
    const list = element('div', 'calculator-collection-list');
    host.append(headingRow, list);

    const readValues = (): readonly AreaValue[] =>
        [...list.querySelectorAll<HTMLElement>('[data-area-item]')].map((card) => ({
            length: card.querySelector<HTMLInputElement>('[name$="_length"]')?.value ?? '',
            width: card.querySelector<HTMLInputElement>('[name$="_width"]')?.value ?? '',
        }));

    const render = (values: readonly AreaValue[]): void => {
        list.replaceChildren(...values.map((value, index) => createAreaCard(config, index, value)));
        add.disabled = values.length >= config.maxItems;
    };
    render(Array.from({ length: config.minItems }, () => ({ length: '', width: '' })));

    add.addEventListener('click', () => {
        const values = readValues();
        if (values.length < config.maxItems) {
            render([...values, { length: '', width: '' }]);
        }
    });
    list.addEventListener('click', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLButtonElement) || !target.matches('[data-remove-area]')) {
            return;
        }
        const card = target.closest<HTMLElement>('[data-area-item]');
        const index = card ? Number(card.dataset.areaItem) : -1;
        const values = readValues();
        if (index >= 0 && values.length > config.minItems) {
            render(values.filter((_, candidateIndex) => candidateIndex !== index));
        }
    });

    return {
        readRaw: (unitSystem) =>
            readValues().map((value) => ({
                ...value,
                unit: unitSystem === 'imperial' ? 'ft' : 'm',
            })),
        setRaw: (values) => {
            if (
                !Array.isArray(values) ||
                values.length < config.minItems ||
                values.length > config.maxItems ||
                !values.every(isAreaValue)
            ) {
                throw new TypeError('Saved area inputs are invalid.');
            }
            render(values.map((value) => ({ length: value.length, width: value.width })));
        },
        convertUnitSystem: (from, to) => {
            render(
                readValues().map((value) => ({
                    length: convertLengthInput(value.length, from, to),
                    width: convertLengthInput(value.width, from, to),
                })),
            );
        },
    };
}
