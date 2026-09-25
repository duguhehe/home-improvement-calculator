import {
    DISABLED_CALCULATOR_ANALYTICS,
    trackAllowedCalculatorEvent,
    type CalculatorAnalyticsAdapter,
} from '../analytics.ts';
import type { UnitSystem } from '../contracts.ts';
import { createCalculatorEngineFor } from '../create-engine.ts';
import { FLOORING_BOX_DEFINITION } from '../definitions/flooring-box.ts';
import type { CalculatorEngine } from '../engine.ts';
import { COVERAGE_PACKAGE_FORMULA } from '../formulas/coverage-package-v1.ts';
import { formatWithPolicy } from '../precision.ts';
import { formatMoney } from '../purchasing.ts';
import { clearErrors, element, fieldError, inputHelp, showErrors } from '../ui/calculator-dom.ts';
import { mountRectangleAreaBuilder } from '../ui/rectangle-area-builder.ts';
import { appendMetricSections, appendResultDetails } from '../ui/result-dom.ts';
import { convertUnit } from '../units.ts';
import { parseFiniteDecimal } from '../validation.ts';
import {
    appendProjectResultAction,
    initializeProjectEdit,
    restoreSessionForm,
    savedInputText,
} from '../../project/calculator-action.ts';

function createFlooringBoxEngine(): CalculatorEngine {
    return createCalculatorEngineFor(FLOORING_BOX_DEFINITION, COVERAGE_PACKAGE_FORMULA);
}

function convertAreaInput(raw: string, from: UnitSystem, to: UnitSystem): string {
    const numeric = parseFiniteDecimal(raw);
    if (numeric === null) {
        return raw;
    }
    const converted = convertUnit(numeric, from === 'imperial' ? 'ft2' : 'm2', to === 'imperial' ? 'ft2' : 'm2');
    return String(Number(converted.toFixed(6)));
}

function createTextField(
    id: string,
    name: string,
    labelText: string,
    helpText: string,
    fieldPath: string,
    options: Readonly<{ placeholder?: string; required?: boolean; maxLength?: number }> = {},
): Readonly<{ field: HTMLElement; input: HTMLInputElement }> {
    const field = element('div', 'calculator-field');
    const label = element('label', 'calculator-label');
    label.htmlFor = id;
    label.textContent = labelText;
    const help = inputHelp(id, helpText);
    const input = element('input', 'calculator-control');
    input.id = id;
    input.name = name;
    input.type = 'text';
    input.inputMode = 'decimal';
    input.required = options.required ?? false;
    input.placeholder = options.placeholder ?? '';
    input.dataset.fieldPath = fieldPath;
    input.setAttribute('aria-describedby', help.id);
    if (options.maxLength !== undefined) {
        input.maxLength = options.maxLength;
    }
    field.append(label, help, input, fieldError(id));
    return { field, input };
}

function renderShoppingList(
    container: HTMLElement,
    execution: ReturnType<CalculatorEngine['calculate']>,
    unitSystem: UnitSystem,
): void {
    const item = execution.viewModel.shoppingList[0];
    if (!item) {
        return;
    }
    const displayUnit = unitSystem === 'imperial' ? 'ft2' : 'm2';
    const required = formatWithPolicy(convertUnit(item.requiredQuantity, item.unit, displayUnit), 'area_practical');
    const purchased = formatWithPolicy(convertUnit(item.purchaseQuantity, item.unit, displayUnit), 'area_practical');
    const unitLabel = unitSystem === 'imperial' ? 'ft²' : 'm²';
    const section = element('section', 'calculator-result-section flooring-shopping-list');
    const heading = element('h3');
    heading.textContent = 'Shopping list';
    const line = element('div', 'flooring-shopping-line');
    const copy = element('div');
    const label = element('strong');
    label.textContent = `${item.packageCount ?? 0} flooring boxes`;
    const detail = element('p', 'calculator-help');
    detail.textContent = `${required} ${unitLabel} required · ${purchased} ${unitLabel} purchased`;
    copy.append(label, detail);
    line.append(copy);
    if (item.estimatedCost) {
        const cost = element('strong');
        cost.textContent = formatMoney(item.estimatedCost);
        line.append(cost);
    }
    section.append(heading, line);
    container.append(section);
}

function renderResult(
    container: HTMLElement,
    execution: ReturnType<CalculatorEngine['calculate']>,
    unitSystem: UnitSystem,
): void {
    container.replaceChildren();
    const heading = element('h2');
    heading.textContent = execution.viewModel.statusMessage;
    container.append(heading);
    appendMetricSections(container, execution.viewModel);
    renderShoppingList(container, execution, unitSystem);
    appendResultDetails(container, execution.viewModel);
    container.hidden = false;
}

function mount(root: HTMLElement, analytics: CalculatorAnalyticsAdapter): void {
    const engine = createFlooringBoxEngine();
    let unitSystem: UnitSystem = FLOORING_BOX_DEFINITION.defaultUnitSystem;
    const layout = element('div', 'flooring-calculator-grid');
    const formCard = element('div', 'calculator-preview-card');
    const form = element('form', 'calculator-form');
    form.noValidate = true;

    const unitSwitch = element('fieldset', 'calculator-unit-switch');
    const unitLegend = element('legend');
    unitLegend.textContent = 'Unit system';
    unitSwitch.append(unitLegend);
    FLOORING_BOX_DEFINITION.unitSystems.forEach((system) => {
        const label = element('label');
        const radio = element('input');
        radio.type = 'radio';
        radio.name = 'unit_system';
        radio.value = system;
        radio.checked = system === unitSystem;
        label.append(radio, document.createTextNode(system === 'imperial' ? 'Imperial' : 'Metric'));
        unitSwitch.append(label);
    });

    const summary = element('div', 'calculator-error-summary');
    summary.hidden = true;
    summary.tabIndex = -1;
    summary.setAttribute('role', 'alert');

    const includedHost = element('section', 'calculator-collection');
    const includedBuilder = mountRectangleAreaBuilder(includedHost, {
        fieldKey: 'included_areas',
        heading: 'Rooms and included areas',
        description: 'Add up to 20 rectangular areas that will receive flooring.',
        itemLabel: 'Room',
        addLabel: 'Add room',
        minItems: 1,
        maxItems: 20,
    });

    const excludedHost = element('section', 'calculator-collection calculator-exclusions');
    const excludedBuilder = mountRectangleAreaBuilder(excludedHost, {
        fieldKey: 'excluded_areas',
        heading: 'Excluded or open areas',
        description: 'Optionally subtract up to 20 rectangular openings or areas without flooring.',
        itemLabel: 'Excluded area',
        addLabel: 'Add exclusion',
        minItems: 0,
        maxItems: 20,
    });

    const optionsGrid = element('div', 'flooring-options-grid');
    const waste = createTextField(
        'flooring-waste-percentage',
        'waste_percentage',
        'Waste percentage',
        'Enter the allowance you chose for this project; 0% is supported.',
        'waste_percentage',
        { placeholder: 'e.g., 10', required: true },
    );
    const coverage = createTextField(
        'flooring-coverage-per-box',
        'coverage_per_box',
        'Coverage per box',
        'Use the coverage printed on the flooring package.',
        'coverage_per_box',
        { placeholder: 'e.g., 20', required: true },
    );
    const price = createTextField(
        'flooring-price-per-box',
        'price_per_box',
        'Price per box (optional)',
        'Enter a decimal amount without a symbol. Money is calculated in integer minor units.',
        'price_per_box',
        { placeholder: 'e.g., 39.98' },
    );
    const currency = createTextField(
        'flooring-currency',
        'currency',
        'Currency code (optional)',
        'Required with a price. Enter a three-letter code such as USD; no conversion occurs.',
        'currency',
        { placeholder: 'USD', maxLength: 3 },
    );
    currency.input.inputMode = 'text';
    currency.input.setAttribute('autocapitalize', 'characters');
    optionsGrid.append(waste.field, coverage.field, price.field, currency.field);

    const submit = element('button', 'button calculator-submit');
    submit.type = 'submit';
    submit.textContent = 'Calculate flooring boxes';
    form.append(unitSwitch, summary, includedHost, excludedHost, optionsGrid, submit);
    formCard.append(form);

    const result = element('section', 'calculator-result flooring-calculator-result');
    result.hidden = true;
    result.setAttribute('aria-live', 'polite');
    layout.append(formCard, result);
    root.replaceChildren(layout);

    const restore = (snapshot: { rawInput: Record<string, unknown>; unitSystem: UnitSystem }): void => {
        const raw = snapshot.rawInput;
        unitSystem = snapshot.unitSystem;
        const radio = unitSwitch.querySelector<HTMLInputElement>(`input[value="${unitSystem}"]`);
        if (radio) radio.checked = true;
        includedBuilder.setRaw(raw.included_areas);
        excludedBuilder.setRaw(raw.excluded_areas);
        waste.input.value = savedInputText(raw.waste_percentage);
        coverage.input.value = savedInputText(raw.coverage_per_box);
        price.input.value = savedInputText(raw.price_per_box);
        currency.input.value = savedInputText(raw.currency);
    };
    void initializeProjectEdit(root, restore).catch((error: unknown) => {
        const notice = element('p', 'project-caution');
        notice.textContent = String(error);
        root.prepend(notice);
    });
    restoreSessionForm(root, FLOORING_BOX_DEFINITION.key, restore);

    unitSwitch.addEventListener('change', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement) || target.name !== 'unit_system') {
            return;
        }
        const next = target.value as UnitSystem;
        includedBuilder.convertUnitSystem(unitSystem, next);
        excludedBuilder.convertUnitSystem(unitSystem, next);
        coverage.input.value = convertAreaInput(coverage.input.value, unitSystem, next);
        unitSystem = next;
        coverage.input.placeholder = next === 'imperial' ? 'e.g., 20' : 'e.g., 1.86';
        result.hidden = true;
        trackAllowedCalculatorEvent(analytics, FLOORING_BOX_DEFINITION.analyticsEvents, {
            name: 'unit_system_changed',
            calculatorKey: FLOORING_BOX_DEFINITION.key,
            payload: { unitSystem: next },
        });
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        trackAllowedCalculatorEvent(analytics, FLOORING_BOX_DEFINITION.analyticsEvents, {
            name: 'calculation_started',
            calculatorKey: FLOORING_BOX_DEFINITION.key,
            payload: { unitSystem },
        });
        const rawInput = {
            included_areas: includedBuilder.readRaw(unitSystem),
            excluded_areas: excludedBuilder.readRaw(unitSystem),
            waste_percentage: waste.input.value,
            coverage_per_box: coverage.input.value,
            coverage_per_box_unit: unitSystem === 'imperial' ? 'ft2' : 'm2',
            price_per_box: price.input.value,
            currency: currency.input.value,
        };
        const execution = engine.calculate(FLOORING_BOX_DEFINITION.key, rawInput, unitSystem);
        if (!execution.result.ok) {
            showErrors(form, summary, execution.viewModel.errors, 'included_areas-heading');
            result.hidden = true;
            trackAllowedCalculatorEvent(analytics, FLOORING_BOX_DEFINITION.analyticsEvents, {
                name: 'calculation_validation_failed',
                calculatorKey: FLOORING_BOX_DEFINITION.key,
                payload: {
                    unitSystem,
                    validationErrorCodes: [...new Set(execution.result.errors.map((error) => error.code))],
                },
            });
            return;
        }
        clearErrors(form, summary);
        renderResult(result, execution, unitSystem);
        appendProjectResultAction(root, result, FLOORING_BOX_DEFINITION, rawInput, unitSystem, execution);
        trackAllowedCalculatorEvent(analytics, FLOORING_BOX_DEFINITION.analyticsEvents, {
            name: 'calculation_succeeded',
            calculatorKey: FLOORING_BOX_DEFINITION.key,
            payload: { unitSystem },
        });
    });

    trackAllowedCalculatorEvent(analytics, FLOORING_BOX_DEFINITION.analyticsEvents, {
        name: 'calculator_view',
        calculatorKey: FLOORING_BOX_DEFINITION.key,
    });
}

export function mountFlooringBoxCalculator(
    analytics: CalculatorAnalyticsAdapter = DISABLED_CALCULATOR_ANALYTICS,
): void {
    const root = document.querySelector<HTMLElement>('[data-flooring-box-calculator]');
    if (root) {
        mount(root, analytics);
    }
}
