import type { UnitSystem } from '../contracts.ts';
import { CALCULATOR_DEFINITIONS } from '../catalog.ts';
import type { CalculatorDefinition, FieldDefinition, MeasurementFieldDefinition } from '../definition.ts';
import { createCalculatorEngine } from '../create-engine.ts';
import { clearErrors, element, fieldError, inputHelp, showErrors } from '../ui/calculator-dom.ts';
import { appendMetricSections, appendResultDetails } from '../ui/result-dom.ts';
import { convertUnit, getUnitDefinition } from '../units.ts';
import { parseFiniteDecimal, type RawCalculatorInput } from '../validation.ts';
import {
    appendProjectResultAction,
    initializeProjectEdit,
    restoreSessionForm,
} from '../../project/calculator-action.ts';
import { formatMoney } from '../purchasing.ts';

const STAGE8_KEYS = new Set([
    'fence_post_concrete',
    'fence_picket_spacing',
    'privacy_fence',
    'deck_screw',
    'deck_joist',
    'deck_footing',
    'drywall_mud',
    'drywall_tape',
    'ceiling_drywall',
    'flooring_waste',
    'underlayment',
    'tile_grout',
    'tile_box',
    'paver_sand',
    'insulation_bags',
    'gravel_driveway',
]);

type ControlRecord = Readonly<{
    field: FieldDefinition;
    input: HTMLInputElement | HTMLSelectElement;
    unit?: HTMLSelectElement;
}>;

function fieldControl(
    field: FieldDefinition,
    unitSystem: UnitSystem,
): Readonly<{ wrapper: HTMLElement; record: ControlRecord }> {
    const wrapper = element('div', 'calculator-field');
    const id = `calculator-${field.key.replaceAll('_', '-')}`;
    const label = element('label', 'calculator-label');
    label.htmlFor = id;
    label.textContent = `${field.label}${field.required ? ' *' : ''}`;
    const help = inputHelp(id, field.description);
    let input: HTMLInputElement | HTMLSelectElement;
    let unit: HTMLSelectElement | undefined;
    if (field.kind === 'select') {
        const select = element('select', 'calculator-control');
        for (const option of field.options) {
            const item = element('option');
            item.value = option.value;
            item.textContent = option.label;
            select.append(item);
        }
        input = select;
    } else {
        const text = element('input', 'calculator-control');
        text.type = 'text';
        text.inputMode =
            field.kind === 'currency'
                ? 'text'
                : field.kind === 'number' && field.inputMode === 'numeric'
                  ? 'numeric'
                  : 'decimal';
        text.autocomplete = 'off';
        if (field.kind === 'currency') text.maxLength = 3;
        input = text;
        if (field.kind === 'measurement') {
            unit = element('select', 'calculator-control');
            unit.name = `${field.key}_unit`;
            unit.setAttribute('aria-label', `${field.label} unit`);
            setUnitOptions(unit, field, unitSystem);
        }
    }
    input.id = id;
    input.name = field.key;
    input.dataset.fieldPath = field.key;
    input.setAttribute('aria-describedby', help.id);
    if (field.required) input.setAttribute('aria-required', 'true');
    const controls = element('div', 'calculator-control-group');
    controls.append(input);
    if (unit) controls.append(unit);
    wrapper.append(label, help, controls, fieldError(id));
    return { wrapper, record: { field, input, ...(unit ? { unit } : {}) } };
}

function setUnitOptions(select: HTMLSelectElement, field: MeasurementFieldDefinition, system: UnitSystem): void {
    select.replaceChildren();
    for (const code of field.units[system]) {
        const option = element('option');
        option.value = code;
        option.textContent = getUnitDefinition(code).symbol;
        option.selected = code === field.defaultUnit[system];
        select.append(option);
    }
}

function rawInput(records: readonly ControlRecord[]): RawCalculatorInput {
    const result: Record<string, unknown> = {};
    for (const record of records) {
        const value = record.input.value.trim();
        if (value !== '') result[record.field.key] = value;
        if (record.unit) result[`${record.field.key}_unit`] = record.unit.value;
    }
    return result;
}

function restore(
    records: readonly ControlRecord[],
    snapshot: Readonly<{ rawInput: RawCalculatorInput; unitSystem: UnitSystem }>,
    switchUnit: (system: UnitSystem, convert: boolean) => void,
): void {
    switchUnit(snapshot.unitSystem, false);
    for (const record of records) {
        const value = snapshot.rawInput[record.field.key];
        record.input.value = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
        if (record.unit) {
            const savedUnit = snapshot.rawInput[`${record.field.key}_unit`];
            if (typeof savedUnit === 'string' && [...record.unit.options].some((option) => option.value === savedUnit))
                record.unit.value = savedUnit;
        }
    }
}

function renderShopping(
    container: HTMLElement,
    shopping: ReturnType<ReturnType<typeof createCalculatorEngine>['calculate']>['result']['shoppingList'],
): void {
    if (shopping.length === 0) return;
    const section = element('section', 'calculator-result-section');
    const heading = element('h3');
    heading.textContent = 'Material shopping lines';
    const list = element('ul', 'calculator-message-list');
    for (const item of shopping) {
        const line = element('li');
        const quantities =
            item.packageCount === undefined
                ? `${item.requiredQuantity.toFixed(3)} ${getUnitDefinition(item.unit).symbol}`
                : `${item.packageCount} package(s); ${item.purchaseQuantity.toFixed(3)} ${getUnitDefinition(item.unit).symbol} purchased`;
        line.textContent = `${item.label}: ${quantities}${item.estimatedCost ? ` · ${formatMoney(item.estimatedCost)}` : ''}`;
        list.append(line);
    }
    section.append(heading, list);
    container.append(section);
}

function mount(root: HTMLElement, definition: CalculatorDefinition): void {
    const engine = createCalculatorEngine();
    let unitSystem = definition.defaultUnitSystem;
    root.replaceChildren();
    const grid = element('div', 'flooring-calculator-grid');
    const card = element('div', 'calculator-preview-card');
    const form = element('form', 'calculator-form');
    form.noValidate = true;
    const intro = element('p', 'calculator-help');
    intro.textContent =
        'Fields marked * are required. Values without a verified universal default must be entered from your project or exact product.';
    const switcher = element('fieldset', 'calculator-unit-switch');
    const legend = element('legend');
    legend.textContent = 'Unit system';
    switcher.append(legend);
    const radios: HTMLInputElement[] = [];
    for (const system of definition.unitSystems) {
        const label = element('label');
        const radio = element('input');
        radio.type = 'radio';
        radio.name = 'unit_system';
        radio.value = system;
        radio.checked = system === unitSystem;
        label.append(radio, document.createTextNode(system === 'imperial' ? 'Imperial' : 'Metric'));
        switcher.append(label);
        radios.push(radio);
    }
    const summary = element('div', 'calculator-error-summary');
    summary.hidden = true;
    summary.tabIndex = -1;
    summary.setAttribute('role', 'alert');
    summary.id = `${definition.key}-errors`;
    const fields = element('div', 'flooring-options-grid');
    const records: ControlRecord[] = [];
    for (const field of definition.fields) {
        const rendered = fieldControl(field, unitSystem);
        fields.append(rendered.wrapper);
        records.push(rendered.record);
    }
    const submit = element('button', 'button');
    submit.id = `${definition.key}-submit`;
    submit.type = 'submit';
    submit.textContent = 'Calculate estimate';
    form.append(intro, switcher, summary, fields, submit);
    card.append(form);
    const result = element('section', 'calculator-result');
    result.hidden = true;
    result.setAttribute('aria-live', 'polite');
    result.setAttribute('aria-atomic', 'true');
    grid.append(card, result);
    root.append(grid);

    const switchUnit = (next: UnitSystem, convert: boolean): void => {
        for (const record of records) {
            if (record.field.kind !== 'measurement' || !record.unit) continue;
            const priorUnit = record.unit.value;
            const priorValue = parseFiniteDecimal(record.input.value);
            setUnitOptions(record.unit, record.field, next);
            if (convert && priorValue !== null) {
                const converted = convertUnit(priorValue, priorUnit as never, record.unit.value as never);
                record.input.value = String(Number(converted.toFixed(6)));
            }
        }
        unitSystem = next;
        radios.forEach((radio) => {
            radio.checked = radio.value === next;
        });
    };
    radios.forEach((radio) =>
        radio.addEventListener('change', () => {
            if (radio.checked) switchUnit(radio.value as UnitSystem, true);
        }),
    );
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        clearErrors(form, summary);
        const input = rawInput(records);
        const execution = engine.calculate(definition.key, input, unitSystem);
        if (!execution.result.ok) {
            showErrors(form, summary, execution.result.errors, submit.id);
            result.hidden = true;
            return;
        }
        result.replaceChildren();
        const title = element('h2');
        title.textContent = `${execution.viewModel.statusMessage} This is an estimate.`;
        result.append(title);
        appendMetricSections(result, execution.viewModel);
        renderShopping(result, execution.result.shoppingList);
        appendResultDetails(result, execution.viewModel);
        appendProjectResultAction(root, result, definition, input, unitSystem, execution);
        result.hidden = false;
    });
    const applyRestore = (snapshot: Readonly<{ rawInput: RawCalculatorInput; unitSystem: UnitSystem }>) =>
        restore(records, snapshot, switchUnit);
    restoreSessionForm(root, definition.key, applyRestore);
    if (root.dataset.projectEditSnapshotUrl) {
        submit.disabled = true;
        submit.setAttribute('aria-busy', 'true');
    }
    void initializeProjectEdit(root, applyRestore)
        .catch((error: unknown) => {
            const notice = element('p', 'project-caution');
            notice.textContent = String(error);
            root.prepend(notice);
        })
        .finally(() => {
            submit.disabled = false;
            submit.removeAttribute('aria-busy');
        });
}

export function mountStage8Calculators(): void {
    document.querySelectorAll<HTMLElement>('[data-calculator-key]').forEach((root) => {
        const key = root.dataset.calculatorKey;
        if (!key || !STAGE8_KEYS.has(key)) return;
        const definition = CALCULATOR_DEFINITIONS.find((candidate) => candidate.key === key);
        if (definition) mount(root, definition);
    });
}
