import {
    DISABLED_CALCULATOR_ANALYTICS,
    trackAllowedCalculatorEvent,
    type CalculatorAnalyticsAdapter,
} from '../analytics.ts';
import type { UnitSystem } from '../contracts.ts';
import { createCalculatorEngineFor } from '../create-engine.ts';
import { DRYWALL_SCREW_DEFINITION } from '../definitions/drywall-screw.ts';
import { DRYWALL_SCREW_DEFINITION_ID } from '../drywall-screw-identifiers.ts';
import type { CalculatorEngine } from '../engine.ts';
import { FASTENER_GRID_FORMULA } from '../formulas/fastener-grid-v1.ts';
import { formatMoney } from '../purchasing.ts';
import {
    CUSTOM_CEILING_RULE_REF,
    CUSTOM_WALL_RULE_REF,
    USG_CEILING_RULE_REF,
    USG_WALL_RULE_REF,
} from '../rules/drywall-fastening.ts';
import { clearErrors, element, fieldError, inputHelp, showErrors } from '../ui/calculator-dom.ts';
import { mountRectangleAreaBuilder, type RectangleAreaBuilder } from '../ui/rectangle-area-builder.ts';
import { appendMetricSections, appendResultDetails } from '../ui/result-dom.ts';
import { convertUnit } from '../units.ts';
import { parseFiniteDecimal } from '../validation.ts';
import {
    appendProjectResultAction,
    initializeProjectEdit,
    restoreSessionForm,
    savedInputText,
} from '../../project/calculator-action.ts';

type TextControl = Readonly<{ field: HTMLElement; input: HTMLInputElement }>;
type SelectControl = Readonly<{ field: HTMLElement; select: HTMLSelectElement }>;
type SurfaceControls = Readonly<{
    section: HTMLElement;
    dimensions: HTMLElement;
    totalArea: HTMLElement;
    included: RectangleAreaBuilder;
    openings: RectangleAreaBuilder;
    total: TextControl;
    openingTotal: TextControl;
    rule: SelectControl;
    framing: TextControl;
    customSpacing: HTMLElement;
    fieldSpacing: TextControl;
    edgeSpacing: TextControl;
}>;

function createEngine(): CalculatorEngine {
    return createCalculatorEngineFor(DRYWALL_SCREW_DEFINITION, FASTENER_GRID_FORMULA);
}

function createTextField(
    id: string,
    labelText: string,
    helpText: string,
    fieldPath: string,
    options: Readonly<{ required?: boolean; placeholder?: string; inputMode?: 'decimal' | 'numeric' | 'text' }> = {},
): TextControl {
    const field = element('div', 'calculator-field');
    const label = element('label', 'calculator-label');
    label.htmlFor = id;
    label.textContent = labelText;
    const help = inputHelp(id, helpText);
    const input = element('input', 'calculator-control');
    input.id = id;
    input.name = fieldPath;
    input.type = 'text';
    input.inputMode = options.inputMode ?? 'decimal';
    input.required = options.required ?? false;
    input.placeholder = options.placeholder ?? '';
    input.dataset.fieldPath = fieldPath;
    input.setAttribute('aria-describedby', help.id);
    field.append(label, help, input, fieldError(id));
    return { field, input };
}

function createSelectField(
    id: string,
    labelText: string,
    helpText: string,
    fieldPath: string,
    options: readonly Readonly<{ value: string; label: string }>[],
): SelectControl {
    const field = element('div', 'calculator-field');
    const label = element('label', 'calculator-label');
    label.htmlFor = id;
    label.textContent = labelText;
    const help = inputHelp(id, helpText);
    const select = element('select', 'calculator-control');
    select.id = id;
    select.name = fieldPath;
    select.dataset.fieldPath = fieldPath;
    select.setAttribute('aria-describedby', help.id);
    options.forEach((option) => {
        const item = element('option');
        item.value = option.value;
        item.textContent = option.label;
        select.append(item);
    });
    field.append(label, help, select, fieldError(id));
    return { field, select };
}

function convertNumericInput(
    input: HTMLInputElement,
    from: 'in' | 'mm' | 'ft2' | 'm2',
    to: 'in' | 'mm' | 'ft2' | 'm2',
): void {
    const value = parseFiniteDecimal(input.value);
    if (value !== null) input.value = String(Number(convertUnit(value, from, to).toFixed(6)));
}

function createSurfaceControls(kind: 'wall' | 'ceiling'): SurfaceControls {
    const title = kind === 'wall' ? 'Wall' : 'Ceiling';
    const section = element('section', 'drywall-surface-section');
    section.dataset.surfaceKind = kind;
    const heading = element('div', 'drywall-section-heading');
    const headingText = element('div');
    const eyebrow = element('p', 'eyebrow');
    eyebrow.textContent = `${title} inputs`;
    const h2 = element('h2');
    h2.textContent = `${title} surface and fastening rule`;
    headingText.append(eyebrow, h2);
    heading.append(headingText);
    section.append(heading);

    const dimensions = element('div');
    dimensions.dataset.surfaceDimensions = '';
    const includedHost = element('section', 'calculator-collection');
    const included = mountRectangleAreaBuilder(includedHost, {
        fieldKey: `${kind}_areas`,
        heading: `${title} surfaces`,
        description: `Add up to 20 separate rectangular ${kind} surfaces.`,
        itemLabel: `${title} surface`,
        addLabel: `Add ${kind} surface`,
        minItems: 1,
        maxItems: 20,
    });
    const openingsHost = element('section', 'calculator-collection calculator-exclusions');
    const openings = mountRectangleAreaBuilder(openingsHost, {
        fieldKey: `${kind}_openings`,
        heading: `${title} openings`,
        description: 'Subtract rectangular doors, windows, access panels, or other openings.',
        itemLabel: 'Opening',
        addLabel: 'Add opening',
        minItems: 0,
        maxItems: 20,
    });
    dimensions.append(includedHost, openingsHost);

    const totalArea = element('div', 'drywall-total-area-grid');
    totalArea.dataset.surfaceTotalArea = '';
    const total = createTextField(
        `${kind}-total-area`,
        `Total ${kind} area`,
        'Gross surface area before openings.',
        `${kind}_total_area`,
        { placeholder: 'e.g., 200' },
    );
    const openingTotal = createTextField(
        `${kind}-openings-area`,
        `Total ${kind} openings`,
        'Optional combined opening area; it must be smaller than the gross surface area.',
        `${kind}_openings_area`,
        { placeholder: 'e.g., 20' },
    );
    totalArea.append(total.field, openingTotal.field);

    const ruleGrid = element('div', 'drywall-rule-grid');
    const rule = createSelectField(
        `${kind}-rule`,
        `${title} fastening rule`,
        'The sourced preset is single-layer USG product guidance. Custom values are explicitly unverified.',
        `${kind}_rule`,
        kind === 'wall'
            ? [
                  { value: USG_WALL_RULE_REF.key, label: 'USG J371 wall — sourced single-layer preset' },
                  { value: CUSTOM_WALL_RULE_REF.key, label: 'Custom wall rule — user supplied' },
              ]
            : [
                  { value: USG_CEILING_RULE_REF.key, label: 'USG J371 ceiling — sourced single-layer preset' },
                  { value: CUSTOM_CEILING_RULE_REF.key, label: 'Custom ceiling rule — user supplied' },
              ],
    );
    const framing = createTextField(
        `${kind}-framing-spacing`,
        `${title} framing spacing`,
        'Actual on-center spacing. Imperial uses inches; Metric uses millimetres.',
        `${kind}_framing_spacing`,
        { required: true, placeholder: '16' },
    );
    framing.input.value = '16';
    ruleGrid.append(rule.field, framing.field);

    const customSpacing = element('div', 'drywall-rule-grid');
    customSpacing.dataset.customRuleFields = kind;
    const fieldSpacing = createTextField(
        `${kind}-field-spacing`,
        `${title} field screw spacing`,
        'Maximum custom spacing along interior framing lines.',
        `${kind}_field_spacing`,
        { placeholder: kind === 'wall' ? '16' : '12' },
    );
    const edgeSpacing = createTextField(
        `${kind}-edge-spacing`,
        `${title} edge screw spacing`,
        'Maximum custom spacing along sheet edges.',
        `${kind}_edge_spacing`,
        { placeholder: kind === 'wall' ? '16' : '12' },
    );
    customSpacing.append(fieldSpacing.field, edgeSpacing.field);

    const sourceNote = element('p', 'drywall-source-note');
    sourceNote.textContent =
        kind === 'wall'
            ? 'USG J371/rev. 9-15: screws up to 16 in apart on walls; preset is limited to its listed single-layer wood-framing applicability.'
            : 'USG J371/rev. 9-15: screws up to 12 in apart on ceilings; preset is limited to its listed single-layer wood-framing applicability.';
    section.append(dimensions, totalArea, ruleGrid, customSpacing, sourceNote);
    return {
        section,
        dimensions,
        totalArea,
        included,
        openings,
        total,
        openingTotal,
        rule,
        framing,
        customSpacing,
        fieldSpacing,
        edgeSpacing,
    };
}

function renderShoppingList(container: HTMLElement, execution: ReturnType<CalculatorEngine['calculate']>): void {
    const item = execution.viewModel.shoppingList[0];
    if (!item) return;
    const section = element('section', 'calculator-result-section drywall-shopping-list');
    const heading = element('h3');
    heading.textContent = 'Shopping list';
    const line = element('div', 'drywall-shopping-line');
    const copy = element('div');
    const label = element('strong');
    label.textContent =
        item.packageCount === undefined
            ? `${item.requiredQuantity} drywall screws`
            : `${item.packageCount} drywall screw package(s)`;
    const detail = element('p', 'calculator-help');
    detail.textContent =
        item.packageCount === undefined
            ? 'No package size was entered; package count is intentionally omitted.'
            : `${item.requiredQuantity} screws required · ${item.purchaseQuantity} screws purchased`;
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

function renderResult(container: HTMLElement, execution: ReturnType<CalculatorEngine['calculate']>): void {
    container.replaceChildren();
    const headingRow = element('div', 'drywall-result-heading');
    const heading = element('h2');
    heading.textContent = execution.viewModel.statusMessage;
    const badge = element('span', 'drywall-estimate-badge');
    badge.textContent = 'Estimate';
    headingRow.append(heading, badge);
    container.append(headingRow);
    appendMetricSections(container, execution.viewModel);
    renderShoppingList(container, execution);
    appendResultDetails(container, execution.viewModel);
    container.hidden = false;
}

function mount(root: HTMLElement, analytics: CalculatorAnalyticsAdapter): void {
    const engine = createEngine();
    let unitSystem: UnitSystem = DRYWALL_SCREW_DEFINITION.defaultUnitSystem;
    const layout = element('div', 'drywall-calculator-grid');
    const formCard = element('div', 'calculator-preview-card');
    const form = element('form', 'calculator-form');
    form.noValidate = true;

    const unitSwitch = element('fieldset', 'calculator-unit-switch');
    const unitLegend = element('legend');
    unitLegend.textContent = 'Unit system';
    unitSwitch.append(unitLegend);
    DRYWALL_SCREW_DEFINITION.unitSystems.forEach((system) => {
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

    const setupGrid = element('div', 'drywall-setup-grid');
    const installation = createSelectField(
        'drywall-installation-type',
        'Installation type',
        'Combined mode calculates wall and ceiling rules independently before totaling them.',
        'installation_type',
        [
            { value: 'wall', label: 'Wall' },
            { value: 'ceiling', label: 'Ceiling' },
            { value: 'combined', label: 'Combined wall and ceiling' },
        ],
    );
    const surfaceMode = createSelectField(
        'drywall-surface-mode',
        'Surface input method',
        'Dimensions report sheet-joint topology; total-area mode is explicitly less precise.',
        'surface_mode',
        [
            { value: 'dimensions', label: 'Surface dimensions' },
            { value: 'total_area', label: 'Total surface area' },
        ],
    );
    setupGrid.append(installation.field, surfaceMode.field);

    const wall = createSurfaceControls('wall');
    const ceiling = createSurfaceControls('ceiling');

    const common = element('section', 'drywall-surface-section');
    const commonHeading = element('div', 'drywall-section-heading');
    const commonTitle = element('div');
    const commonEyebrow = element('p', 'eyebrow');
    commonEyebrow.textContent = 'Sheet and purchase inputs';
    const commonH2 = element('h2');
    commonH2.textContent = 'Sheet, assembly, layers, and optional package';
    commonTitle.append(commonEyebrow, commonH2);
    commonHeading.append(commonTitle);
    const commonGrid = element('div', 'drywall-common-grid');
    const sheetLength = createTextField(
        'drywall-sheet-length',
        'Sheet length',
        'Imperial uses inches; Metric uses millimetres.',
        'sheet_length',
        { required: true },
    );
    const sheetWidth = createTextField(
        'drywall-sheet-width',
        'Sheet width',
        'The grid assumes framing lines run along this sheet dimension.',
        'sheet_width',
        { required: true },
    );
    sheetLength.input.value = '96';
    sheetWidth.input.value = '48';
    const thickness = createSelectField(
        'drywall-sheet-thickness',
        'Sheet thickness',
        'Checks sourced preset applicability.',
        'sheet_thickness',
        [
            { value: '0.5', label: '1/2 in (12.7 mm)' },
            { value: '0.625', label: '5/8 in (15.9 mm)' },
        ],
    );
    const framingType = createSelectField(
        'drywall-framing-type',
        'Framing type',
        'The USG preset on this page is limited to wood framing.',
        'framing_type',
        [
            { value: 'wood', label: 'Wood framing' },
            { value: 'steel', label: 'Steel framing' },
            { value: 'other', label: 'Other or unknown' },
        ],
    );
    const assemblyType = createSelectField(
        'drywall-assembly-type',
        'Assembly type',
        'Special and tested assemblies are rejected instead of silently using a generic rule.',
        'assembly_type',
        [
            { value: 'standard_nonrated', label: 'Standard non-rated assembly' },
            { value: 'special_or_tested', label: 'Fire-rated, tested, or special assembly' },
        ],
    );
    const layers = createTextField(
        'drywall-layers',
        'Number of layers',
        'Enter a whole number from 1 to 5. Sourced presets support one layer.',
        'layers',
        { required: true, inputMode: 'numeric' },
    );
    layers.input.value = '1';
    const allowance = createTextField(
        'drywall-allowance',
        'Allowance percentage',
        'Enter the project allowance explicitly; 0% is supported.',
        'allowance_percentage',
        { required: true, placeholder: 'e.g., 10' },
    );
    const packageSize = createTextField(
        'drywall-package-size',
        'Screws per package (optional)',
        'Use a positive whole count from the package.',
        'screws_per_package',
        { inputMode: 'numeric', placeholder: 'e.g., 1000' },
    );
    const price = createTextField(
        'drywall-package-price',
        'Package price (optional)',
        'Enter a decimal amount without a currency symbol.',
        'package_price',
        { placeholder: 'e.g., 29.99' },
    );
    const currency = createTextField(
        'drywall-currency',
        'Currency code (optional)',
        'Required with price; no currency conversion occurs.',
        'currency',
        { inputMode: 'text', placeholder: 'USD' },
    );
    currency.input.maxLength = 3;
    currency.input.setAttribute('autocapitalize', 'characters');
    commonGrid.append(
        sheetLength.field,
        sheetWidth.field,
        thickness.field,
        framingType.field,
        assemblyType.field,
        layers.field,
        allowance.field,
        packageSize.field,
        price.field,
        currency.field,
    );
    common.append(commonHeading, commonGrid);

    const submit = element('button', 'button calculator-submit');
    submit.type = 'submit';
    submit.textContent = 'Estimate drywall screws';
    form.append(unitSwitch, summary, setupGrid, wall.section, ceiling.section, common, submit);
    formCard.append(form);
    const result = element('section', 'calculator-result drywall-calculator-result');
    result.hidden = true;
    result.setAttribute('aria-live', 'polite');
    layout.append(formCard, result);
    root.replaceChildren(layout);

    const updateVisibility = (): void => {
        const selectedInstallation = installation.select.value;
        wall.section.hidden = selectedInstallation === 'ceiling';
        ceiling.section.hidden = selectedInstallation === 'wall';
        for (const controls of [wall, ceiling]) {
            controls.dimensions.hidden = surfaceMode.select.value !== 'dimensions';
            controls.totalArea.hidden = surfaceMode.select.value !== 'total_area';
            controls.customSpacing.hidden = !controls.rule.select.value.startsWith('custom_');
        }
        result.hidden = true;
    };
    installation.select.addEventListener('change', updateVisibility);
    surfaceMode.select.addEventListener('change', updateVisibility);
    wall.rule.select.addEventListener('change', updateVisibility);
    ceiling.rule.select.addEventListener('change', updateVisibility);
    updateVisibility();

    const restore = (snapshot: { rawInput: Record<string, unknown>; unitSystem: UnitSystem }): void => {
        const raw = snapshot.rawInput;
        unitSystem = snapshot.unitSystem;
        const radio = unitSwitch.querySelector<HTMLInputElement>(`input[value="${unitSystem}"]`);
        if (radio) radio.checked = true;
        installation.select.value = savedInputText(raw.installation_type, 'wall');
        surfaceMode.select.value = savedInputText(raw.surface_mode, 'dimensions');
        sheetLength.input.value = savedInputText(raw.sheet_length);
        sheetWidth.input.value = savedInputText(raw.sheet_width);
        thickness.select.value = savedInputText(raw.sheet_thickness);
        framingType.select.value = savedInputText(raw.framing_type);
        assemblyType.select.value = savedInputText(raw.assembly_type);
        layers.input.value = savedInputText(raw.layers);
        allowance.input.value = savedInputText(raw.allowance_percentage);
        packageSize.input.value = savedInputText(raw.screws_per_package);
        price.input.value = savedInputText(raw.package_price);
        currency.input.value = savedInputText(raw.currency);
        for (const [kind, controls] of [
            ['wall', wall],
            ['ceiling', ceiling],
        ] as const) {
            controls.rule.select.value = savedInputText(raw[`${kind}_rule`]);
            controls.framing.input.value = savedInputText(raw[`${kind}_framing_spacing`]);
            controls.fieldSpacing.input.value = savedInputText(raw[`${kind}_field_spacing`]);
            controls.edgeSpacing.input.value = savedInputText(raw[`${kind}_edge_spacing`]);
            controls.total.input.value = savedInputText(raw[`${kind}_total_area`]);
            controls.openingTotal.input.value = savedInputText(raw[`${kind}_openings_area`]);
            if (raw[`${kind}_areas`] !== undefined) controls.included.setRaw(raw[`${kind}_areas`]);
            if (raw[`${kind}_openings`] !== undefined) controls.openings.setRaw(raw[`${kind}_openings`]);
        }
        updateVisibility();
    };
    void initializeProjectEdit(root, restore).catch((error: unknown) => {
        const notice = element('p', 'project-caution');
        notice.textContent = String(error);
        root.prepend(notice);
    });
    restoreSessionForm(root, DRYWALL_SCREW_DEFINITION.key, restore);

    unitSwitch.addEventListener('change', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement) || target.name !== 'unit_system') return;
        const next = target.value as UnitSystem;
        for (const controls of [wall, ceiling]) {
            controls.included.convertUnitSystem(unitSystem, next);
            controls.openings.convertUnitSystem(unitSystem, next);
            convertNumericInput(
                controls.total.input,
                unitSystem === 'imperial' ? 'ft2' : 'm2',
                next === 'imperial' ? 'ft2' : 'm2',
            );
            convertNumericInput(
                controls.openingTotal.input,
                unitSystem === 'imperial' ? 'ft2' : 'm2',
                next === 'imperial' ? 'ft2' : 'm2',
            );
            for (const control of [controls.framing.input, controls.fieldSpacing.input, controls.edgeSpacing.input]) {
                convertNumericInput(
                    control,
                    unitSystem === 'imperial' ? 'in' : 'mm',
                    next === 'imperial' ? 'in' : 'mm',
                );
            }
        }
        convertNumericInput(
            sheetLength.input,
            unitSystem === 'imperial' ? 'in' : 'mm',
            next === 'imperial' ? 'in' : 'mm',
        );
        convertNumericInput(
            sheetWidth.input,
            unitSystem === 'imperial' ? 'in' : 'mm',
            next === 'imperial' ? 'in' : 'mm',
        );
        unitSystem = next;
        result.hidden = true;
        trackAllowedCalculatorEvent(analytics, DRYWALL_SCREW_DEFINITION.analyticsEvents, {
            name: 'unit_system_changed',
            calculatorKey: DRYWALL_SCREW_DEFINITION.key,
            payload: { unitSystem: next },
        });
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        trackAllowedCalculatorEvent(analytics, DRYWALL_SCREW_DEFINITION.analyticsEvents, {
            name: 'calculation_started',
            calculatorKey: DRYWALL_SCREW_DEFINITION.key,
            payload: { unitSystem },
        });
        const lengthUnit = unitSystem === 'imperial' ? 'in' : 'mm';
        const areaUnit = unitSystem === 'imperial' ? 'ft2' : 'm2';
        const rawInput: Record<string, unknown> = {
            installation_type: installation.select.value,
            surface_mode: surfaceMode.select.value,
            sheet_length: sheetLength.input.value,
            sheet_length_unit: lengthUnit,
            sheet_width: sheetWidth.input.value,
            sheet_width_unit: lengthUnit,
            sheet_thickness: thickness.select.value,
            framing_type: framingType.select.value,
            assembly_type: assemblyType.select.value,
            layers: layers.input.value,
            allowance_percentage: allowance.input.value,
            screws_per_package: packageSize.input.value,
            package_price: price.input.value,
            currency: currency.input.value,
        };
        const selectedKinds =
            installation.select.value === 'combined'
                ? [wall, ceiling]
                : installation.select.value === 'wall'
                  ? [wall]
                  : [ceiling];
        for (const controls of selectedKinds) {
            const kind = controls === wall ? 'wall' : 'ceiling';
            rawInput[`${kind}_rule`] = controls.rule.select.value;
            rawInput[`${kind}_framing_spacing`] = controls.framing.input.value;
            rawInput[`${kind}_framing_spacing_unit`] = lengthUnit;
            rawInput[`${kind}_field_spacing`] = controls.fieldSpacing.input.value;
            rawInput[`${kind}_field_spacing_unit`] = lengthUnit;
            rawInput[`${kind}_edge_spacing`] = controls.edgeSpacing.input.value;
            rawInput[`${kind}_edge_spacing_unit`] = lengthUnit;
            if (surfaceMode.select.value === 'dimensions') {
                rawInput[`${kind}_areas`] = controls.included.readRaw(unitSystem);
                rawInput[`${kind}_openings`] = controls.openings.readRaw(unitSystem);
            } else {
                rawInput[`${kind}_total_area`] = controls.total.input.value;
                rawInput[`${kind}_total_area_unit`] = areaUnit;
                rawInput[`${kind}_openings_area`] = controls.openingTotal.input.value;
                rawInput[`${kind}_openings_area_unit`] = areaUnit;
            }
        }
        const execution = engine.calculate(DRYWALL_SCREW_DEFINITION_ID, rawInput, unitSystem);
        if (!execution.result.ok) {
            showErrors(form, summary, execution.viewModel.errors, 'drywall-installation-type');
            result.hidden = true;
            trackAllowedCalculatorEvent(analytics, DRYWALL_SCREW_DEFINITION.analyticsEvents, {
                name: 'calculation_validation_failed',
                calculatorKey: DRYWALL_SCREW_DEFINITION.key,
                payload: {
                    unitSystem,
                    validationErrorCodes: [...new Set(execution.result.errors.map((error) => error.code))],
                },
            });
            return;
        }
        clearErrors(form, summary);
        renderResult(result, execution);
        appendProjectResultAction(root, result, DRYWALL_SCREW_DEFINITION, rawInput, unitSystem, execution);
        trackAllowedCalculatorEvent(analytics, DRYWALL_SCREW_DEFINITION.analyticsEvents, {
            name: 'calculation_succeeded',
            calculatorKey: DRYWALL_SCREW_DEFINITION.key,
            payload: { unitSystem },
        });
    });

    trackAllowedCalculatorEvent(analytics, DRYWALL_SCREW_DEFINITION.analyticsEvents, {
        name: 'calculator_view',
        calculatorKey: DRYWALL_SCREW_DEFINITION.key,
    });
}

export function mountDrywallScrewCalculator(
    analytics: CalculatorAnalyticsAdapter = DISABLED_CALCULATOR_ANALYTICS,
): void {
    const root = document.querySelector<HTMLElement>('[data-drywall-screw-calculator]');
    if (root) mount(root, analytics);
}
