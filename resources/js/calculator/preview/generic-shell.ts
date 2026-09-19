import { CALCULATOR_DEFINITIONS } from '../catalog.ts';
import type { FieldError, UnitSystem } from '../contracts.ts';
import { createCalculatorEngine } from '../create-engine.ts';
import type { FieldDefinition, MeasurementFieldDefinition } from '../definition.ts';
import { parseFeetInches } from '../feet-inches.ts';
import { convertUnit, fromSi, toSi } from '../units.ts';
import { parseFiniteDecimal } from '../validation.ts';

const definition = CALCULATOR_DEFINITIONS[0];

function createElement<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    if (className) {
        element.className = className;
    }
    return element;
}

function inputId(fieldKey: string): string {
    return `calculator-field-${fieldKey}`;
}

function renderField(field: FieldDefinition, unitSystem: UnitSystem): HTMLElement {
    const wrapper = createElement('div', 'calculator-field');
    const label = createElement('label', 'calculator-label');
    label.htmlFor = inputId(field.key);
    label.textContent = field.label;
    wrapper.append(label);

    const description = createElement('p', 'calculator-help');
    description.id = `${inputId(field.key)}-help`;
    description.textContent = field.description;
    wrapper.append(description);

    if (field.kind === 'select') {
        const select = createElement('select', 'calculator-control');
        select.id = inputId(field.key);
        select.name = field.key;
        select.required = field.required;
        select.setAttribute('aria-describedby', description.id);
        for (const optionDefinition of field.options) {
            const option = createElement('option');
            option.value = optionDefinition.value;
            option.textContent = optionDefinition.label;
            select.append(option);
        }
        wrapper.append(select);
    } else if (field.kind === 'boolean') {
        const input = createElement('input');
        input.id = inputId(field.key);
        input.name = field.key;
        input.type = 'checkbox';
        input.checked = field.defaultValue;
        input.setAttribute('aria-describedby', description.id);
        wrapper.append(input);
    } else if (field.kind === 'segment_collection' || field.kind === 'area_collection') {
        const input = createElement('textarea', 'calculator-control');
        input.id = inputId(field.key);
        input.name = field.key;
        input.required = field.required;
        input.rows = 5;
        input.placeholder = 'Segment collections use a registered calculator-specific component.';
        input.setAttribute('aria-describedby', description.id);
        wrapper.append(input);
    } else if (field.kind === 'currency') {
        const input = createElement('input', 'calculator-control');
        input.id = inputId(field.key);
        input.name = field.key;
        input.type = 'text';
        input.inputMode = 'text';
        input.maxLength = 3;
        input.required = field.required;
        input.placeholder = 'USD';
        input.setAttribute('aria-describedby', description.id);
        wrapper.append(input);
    } else if (field.kind === 'material_layer_collection') {
        const note = createElement('p', 'calculator-help');
        note.textContent = 'This field uses its calculator-specific accessible layer editor.';
        wrapper.append(note);
    } else {
        const controlGroup = createElement('div', 'calculator-control-group');
        const input = createElement('input', 'calculator-control');
        input.id = inputId(field.key);
        input.name = field.key;
        input.required = field.required;
        input.inputMode = field.inputMode;
        input.setAttribute('aria-describedby', description.id);

        if (field.kind === 'measurement') {
            const useFeetInches = unitSystem === 'imperial' && field.imperialFormat === 'feet_inches';
            input.type = useFeetInches ? 'text' : 'number';
            input.inputMode = useFeetInches ? 'text' : 'decimal';
            input.placeholder = useFeetInches ? '12 ft 6 in' : '3.81';
            if (!useFeetInches) {
                input.step = 'any';
            }

            const unit = createElement('select', 'calculator-unit-control');
            unit.name = `${field.key}_unit`;
            unit.setAttribute('aria-label', `${field.label} unit`);
            for (const unitCode of field.units[unitSystem]) {
                const option = createElement('option');
                option.value = unitCode;
                option.textContent = unitCode;
                option.selected = unitCode === field.defaultUnit[unitSystem];
                unit.append(option);
            }
            if (useFeetInches) {
                unit.hidden = true;
            }
            controlGroup.append(input, unit);
        } else {
            input.type = 'number';
            input.step = field.kind === 'money' ? '0.01' : 'any';
            controlGroup.append(input);
        }
        wrapper.append(controlGroup);
    }

    const error = createElement('p', 'calculator-field-error');
    error.id = `${inputId(field.key)}-error`;
    error.hidden = true;
    wrapper.append(error);

    return wrapper;
}

function readForm(form: HTMLFormElement): Readonly<Record<string, unknown>> {
    const raw: Record<string, unknown> = {};
    const formData = new FormData(form);
    for (const field of definition.fields) {
        if (field.kind === 'boolean') {
            raw[field.key] = formData.has(field.key);
        } else if (field.kind === 'segment_collection' || field.kind === 'area_collection') {
            const value = formData.get(field.key);
            try {
                raw[field.key] = typeof value === 'string' ? JSON.parse(value) : [];
            } catch {
                raw[field.key] = value;
            }
        } else {
            const value = formData.get(field.key);
            raw[field.key] = typeof value === 'string' ? value : '';
        }
        if (field.kind === 'measurement') {
            const unit = formData.get(`${field.key}_unit`);
            raw[`${field.key}_unit`] = typeof unit === 'string' ? unit : undefined;
        }
    }
    return raw;
}

function clearErrors(form: HTMLFormElement): void {
    for (const field of definition.fields) {
        const input = form.elements.namedItem(field.key);
        if (input instanceof HTMLElement) {
            input.removeAttribute('aria-invalid');
            input.setAttribute('aria-describedby', `${inputId(field.key)}-help`);
        }
        const error = document.getElementById(`${inputId(field.key)}-error`);
        if (error) {
            error.hidden = true;
            error.textContent = '';
        }
    }
}

function showErrors(form: HTMLFormElement, errors: readonly FieldError[], summary: HTMLElement): void {
    clearErrors(form);
    summary.replaceChildren();
    const heading = createElement('p');
    heading.textContent = 'Please correct the following:';
    const list = createElement('ul');

    for (const fieldError of errors) {
        const item = createElement('li');
        const link = createElement('a');
        link.href = `#${inputId(fieldError.field)}`;
        link.textContent = fieldError.message;
        item.append(link);
        list.append(item);

        const input = form.elements.namedItem(fieldError.field);
        if (input instanceof HTMLElement) {
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute(
                'aria-describedby',
                `${inputId(fieldError.field)}-help ${inputId(fieldError.field)}-error`,
            );
        }
        const inlineError = document.getElementById(`${inputId(fieldError.field)}-error`);
        if (inlineError) {
            inlineError.textContent = fieldError.message;
            inlineError.hidden = false;
        }
    }

    summary.append(heading, list);
    summary.hidden = false;
    summary.focus();
}

function formatFeetInches(metres: number): string {
    const totalInches = convertUnit(metres, 'm', 'in');
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round((totalInches - feet * 12) * 1000) / 1000;
    return `${feet} ft ${inches} in`;
}

function convertMeasurementInput(
    field: MeasurementFieldDefinition,
    form: HTMLFormElement,
    from: UnitSystem,
    to: UnitSystem,
): string | null {
    const input = form.elements.namedItem(field.key);
    if (!(input instanceof HTMLInputElement) || input.value.trim() === '') {
        return null;
    }

    let siValue: number | null = null;
    if (from === 'imperial' && field.imperialFormat === 'feet_inches') {
        const parsed = parseFeetInches(input.value);
        siValue = parsed.ok ? parsed.metres : null;
    } else {
        const numeric = parseFiniteDecimal(input.value);
        const unitControl = form.elements.namedItem(`${field.key}_unit`);
        const unit = unitControl instanceof HTMLSelectElement ? unitControl.value : field.defaultUnit[from];
        if (numeric !== null) {
            siValue = toSi(numeric, unit as never);
        }
    }

    if (siValue === null) {
        return null;
    }
    if (to === 'imperial' && field.imperialFormat === 'feet_inches') {
        return formatFeetInches(siValue);
    }
    return String(Math.round(fromSi(siValue, field.defaultUnit[to] as never) * 1000) / 1000);
}

function mount(root: HTMLElement): void {
    const engine = createCalculatorEngine();
    let unitSystem: UnitSystem = definition.defaultUnitSystem;
    const form = createElement('form', 'calculator-form');
    form.noValidate = true;

    const unitFieldset = createElement('fieldset', 'calculator-unit-switch');
    const unitLegend = createElement('legend');
    unitLegend.textContent = 'Unit system';
    unitFieldset.append(unitLegend);
    for (const system of definition.unitSystems) {
        const label = createElement('label');
        const radio = createElement('input');
        radio.type = 'radio';
        radio.name = 'unit_system';
        radio.value = system;
        radio.checked = system === unitSystem;
        label.append(radio, document.createTextNode(system === 'imperial' ? 'Imperial' : 'Metric'));
        unitFieldset.append(label);
    }

    const errorSummary = createElement('div', 'calculator-error-summary');
    errorSummary.tabIndex = -1;
    errorSummary.hidden = true;
    errorSummary.setAttribute('role', 'alert');
    const fields = createElement('div', 'calculator-fields');
    const button = createElement('button', 'button calculator-submit');
    button.type = 'submit';
    button.textContent = 'Calculate';
    form.append(unitFieldset, errorSummary, fields, button);

    const result = createElement('section', 'calculator-result');
    result.hidden = true;
    result.setAttribute('aria-live', 'polite');

    const renderFields = (preservedValues: Readonly<Record<string, string>> = {}): void => {
        fields.replaceChildren();
        for (const field of definition.fields) {
            const rendered = renderField(field, unitSystem);
            fields.append(rendered);
            const input = rendered.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${field.key}"]`);
            const preservedValue = preservedValues[field.key];
            if (input && preservedValue !== undefined) {
                input.value = preservedValue;
            }
        }
    };

    renderFields();
    unitFieldset.addEventListener('change', (event) => {
        const radio = event.target;
        if (!(radio instanceof HTMLInputElement) || radio.name !== 'unit_system') {
            return;
        }
        const next = radio.value as UnitSystem;
        const preserved: Record<string, string> = {};
        for (const field of definition.fields) {
            const input = form.elements.namedItem(field.key);
            if (field.kind === 'measurement') {
                const converted = convertMeasurementInput(field, form, unitSystem, next);
                if (converted !== null) {
                    preserved[field.key] = converted;
                }
            } else if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
                preserved[field.key] = input.value;
            }
        }
        unitSystem = next;
        renderFields(preserved);
        result.hidden = true;
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const execution = engine.calculate(definition.key, readForm(form), unitSystem);
        if (!execution.result.ok) {
            showErrors(form, execution.viewModel.errors, errorSummary);
            result.hidden = true;
            return;
        }

        clearErrors(form);
        errorSummary.hidden = true;
        result.replaceChildren();
        const heading = createElement('h2');
        heading.textContent = execution.viewModel.statusMessage;
        result.append(heading);
        for (const section of execution.viewModel.sections) {
            const sectionElement = createElement('div', 'calculator-result-section');
            const title = createElement('h3');
            title.textContent = section.title;
            sectionElement.append(title);
            for (const metric of section.metrics) {
                const metricElement = createElement('p', 'calculator-result-metric');
                const label = createElement('span');
                label.textContent = metric.label;
                const value = createElement('strong');
                value.textContent = `${metric.value} ${metric.unit}`;
                metricElement.append(label, value);
                sectionElement.append(metricElement);
            }
            result.append(sectionElement);
        }
        const provenance = createElement('p', 'calculator-provenance');
        provenance.textContent = `Formula provenance: ${execution.viewModel.provenanceLabel}`;
        result.append(provenance);
        result.hidden = false;
    });

    root.replaceChildren(form, result);
}

export function mountGenericCalculatorPreview(): void {
    const root = document.querySelector<HTMLElement>('[data-calculator-preview]');
    if (root) {
        mount(root);
    }
}
