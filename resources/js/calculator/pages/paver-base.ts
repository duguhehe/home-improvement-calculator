import {
    DISABLED_CALCULATOR_ANALYTICS,
    trackAllowedCalculatorEvent,
    type CalculatorAnalyticsAdapter,
} from '../analytics.ts';
import type { ShoppingListItem, UnitCode, UnitSystem, VisualizationObject, VisualizationValue } from '../contracts.ts';
import { createCalculatorEngineFor } from '../create-engine.ts';
import { PAVER_BASE_DEFINITION } from '../definitions/paver-base.ts';
import type { CalculatorEngine } from '../engine.ts';
import { LAYER_VOLUME_FORMULA } from '../formulas/layer-volume-v1.ts';
import { formatWithPolicy } from '../precision.ts';
import { formatMoney } from '../purchasing.ts';
import {
    BELGARD_BASE_REFERENCE_REF,
    BELGARD_BEDDING_REFERENCE_REF,
    CUSTOM_BASE_RULE_REF,
    CUSTOM_BEDDING_RULE_REF,
} from '../rules/paver-layers.ts';
import { clearErrors, element, fieldError, inputHelp, showErrors } from '../ui/calculator-dom.ts';
import { mountRectangleAreaBuilder } from '../ui/rectangle-area-builder.ts';
import { appendMetricSections, appendResultDetails } from '../ui/result-dom.ts';
import { convertUnit, getUnitDefinition } from '../units.ts';
import { parseFiniteDecimal } from '../validation.ts';
import {
    appendProjectResultAction,
    initializeProjectEdit,
    restoreSessionForm,
    savedInputText,
} from '../../project/calculator-action.ts';

type LayerKey = 'aggregate_base' | 'bedding_layer';
type LayerElements = Readonly<{
    key: LayerKey;
    card: HTMLElement;
    enabled: HTMLInputElement;
    materialLabel: HTMLInputElement;
    rule: HTMLSelectElement;
    depth: HTMLInputElement;
    depthUnit: HTMLSelectElement;
    depthConfirmed: HTMLInputElement;
    multiplier: HTMLInputElement;
    waste: HTMLInputElement;
    density: HTMLInputElement;
    densityUnit: HTMLSelectElement;
    densityBasis: HTMLSelectElement;
    purchaseMethod: HTMLSelectElement;
    packageVolume: HTMLInputElement;
    packageVolumeUnit: HTMLSelectElement;
    packageMass: HTMLInputElement;
    packageMassUnit: HTMLSelectElement;
    unitPrice: HTMLInputElement;
    priceUnit: HTMLSelectElement;
    currency: HTMLInputElement;
    sourceNote: HTMLElement;
}>;

const UNIT_OPTIONS = {
    depth: { imperial: ['in'], metric: ['mm', 'cm'] },
    density: { imperial: ['lb_ft3'], metric: ['kg_m3'] },
    volume: { imperial: ['ft3', 'yd3'], metric: ['l', 'm3'] },
    mass: { imperial: ['lb', 'us_ton'], metric: ['kg'] },
} as const;

function createPaverBaseEngine(): CalculatorEngine {
    return createCalculatorEngineFor(PAVER_BASE_DEFINITION, LAYER_VOLUME_FORMULA);
}

function createSelectField(
    id: string,
    labelText: string,
    helpText: string,
    fieldPath: string,
    options: readonly Readonly<{ value: string; label: string }>[],
): Readonly<{ field: HTMLElement; select: HTMLSelectElement }> {
    const field = element('div', 'calculator-field');
    const label = element('label', 'calculator-label');
    label.htmlFor = id;
    label.textContent = labelText;
    const help = inputHelp(id, helpText);
    const select = element('select', 'calculator-control');
    select.id = id;
    select.name = id;
    select.dataset.fieldPath = fieldPath;
    select.setAttribute('aria-describedby', help.id);
    for (const optionValue of options) {
        const option = element('option');
        option.value = optionValue.value;
        option.textContent = optionValue.label;
        select.append(option);
    }
    field.append(label, help, select, fieldError(id));
    return { field, select };
}

function createTextField(
    id: string,
    labelText: string,
    helpText: string,
    fieldPath: string,
    placeholder = '',
): Readonly<{ field: HTMLElement; input: HTMLInputElement }> {
    const field = element('div', 'calculator-field');
    const label = element('label', 'calculator-label');
    label.htmlFor = id;
    label.textContent = labelText;
    const help = inputHelp(id, helpText);
    const input = element('input', 'calculator-control');
    input.id = id;
    input.name = id;
    input.type = 'text';
    input.inputMode = 'decimal';
    input.placeholder = placeholder;
    input.dataset.fieldPath = fieldPath;
    input.setAttribute('aria-describedby', help.id);
    field.append(label, help, input, fieldError(id));
    return { field, input };
}

function createMeasurementField(
    id: string,
    labelText: string,
    helpText: string,
    fieldPath: string,
    kind: keyof typeof UNIT_OPTIONS,
    unitSystem: UnitSystem,
): Readonly<{ field: HTMLElement; input: HTMLInputElement; unit: HTMLSelectElement }> {
    const field = element('div', 'calculator-field');
    const label = element('label', 'calculator-label');
    label.htmlFor = id;
    label.textContent = labelText;
    const help = inputHelp(id, helpText);
    const group = element('div', 'calculator-control-group');
    const input = element('input', 'calculator-control');
    input.id = id;
    input.name = id;
    input.type = 'text';
    input.inputMode = 'decimal';
    input.dataset.fieldPath = fieldPath;
    input.dataset.unitKind = kind;
    input.setAttribute('aria-describedby', help.id);
    const unit = element('select', 'calculator-unit-control');
    unit.id = `${id}-unit`;
    unit.name = `${id}_unit`;
    unit.dataset.unitKind = kind;
    unit.setAttribute('aria-label', `${labelText} unit`);
    for (const unitCode of UNIT_OPTIONS[kind][unitSystem]) {
        const option = element('option');
        option.value = unitCode;
        option.textContent = getUnitDefinition(unitCode).symbol;
        unit.append(option);
    }
    group.append(input, unit);
    field.append(label, help, group, fieldError(id));
    return { field, input, unit };
}

function createCheckbox(
    id: string,
    labelText: string,
    helpText: string,
    fieldPath: string,
): Readonly<{ field: HTMLElement; input: HTMLInputElement }> {
    const field = element('div', 'paver-check-field');
    const input = element('input');
    input.id = id;
    input.name = id;
    input.type = 'checkbox';
    input.dataset.fieldPath = fieldPath;
    const copy = element('span');
    const label = element('label');
    label.htmlFor = id;
    label.textContent = labelText;
    const help = element('small');
    help.id = `${id}-help`;
    help.textContent = helpText;
    input.setAttribute('aria-describedby', help.id);
    copy.append(label, help, fieldError(id));
    field.append(input, copy);
    return { field, input };
}

function updateUnitSelect(select: HTMLSelectElement, kind: keyof typeof UNIT_OPTIONS, system: UnitSystem): void {
    const current = select.value;
    select.replaceChildren();
    for (const unitCode of UNIT_OPTIONS[kind][system]) {
        const option = element('option');
        option.value = unitCode;
        option.textContent = getUnitDefinition(unitCode).symbol;
        select.append(option);
    }
    if ([...select.options].some((option) => option.value === current)) select.value = current;
}

function convertMeasurement(
    input: HTMLInputElement,
    select: HTMLSelectElement,
    kind: keyof typeof UNIT_OPTIONS,
    targetSystem: UnitSystem,
): void {
    const numeric = parseFiniteDecimal(input.value);
    const oldUnit = select.value as UnitCode;
    updateUnitSelect(select, kind, targetSystem);
    const newUnit = select.value as UnitCode;
    if (numeric !== null) input.value = String(Number(convertUnit(numeric, oldUnit, newUnit).toFixed(6)));
}

function mountLayerCard(host: HTMLElement, key: LayerKey, unitSystem: UnitSystem): LayerElements {
    const index = key === 'aggregate_base' ? 0 : 1;
    const title = key === 'aggregate_base' ? 'Aggregate base' : 'Bedding layer';
    const card = element('fieldset', 'paver-layer-card');
    card.dataset.layerKey = key;
    const legend = element('legend');
    legend.textContent = title;
    card.append(legend);

    const enabled = createCheckbox(
        `paver-${key}-enabled`,
        `Include ${title.toLowerCase()}`,
        'Enabled layers are calculated and listed separately.',
        `layers.${index}.enabled`,
    );
    enabled.input.checked = true;
    const material = createTextField(
        `paver-${key}-material`,
        'Material label',
        'Use a clear supplier-facing label for this shopping-list line.',
        `layers.${index}.material_label`,
    );
    material.input.value = key === 'aggregate_base' ? 'Aggregate base' : 'Bedding sand';
    const sourcedRef = key === 'aggregate_base' ? BELGARD_BASE_REFERENCE_REF : BELGARD_BEDDING_REFERENCE_REF;
    const customRef = key === 'aggregate_base' ? CUSTOM_BASE_RULE_REF : CUSTOM_BEDDING_RULE_REF;
    const rule = createSelectField(
        `paver-${key}-rule`,
        'Depth reference',
        'Sourced guidance is reference-only; custom values remain unverified.',
        `layers.${index}.rule_key`,
        [
            {
                value: sourcedRef.key,
                label:
                    key === 'aggregate_base'
                        ? 'Belgard pedestrian reference — 4–6 in'
                        : 'Belgard pedestrian reference — at least 1 in',
            },
            { value: customRef.key, label: 'Custom project input' },
        ],
    );
    const depth = createMeasurementField(
        `paver-${key}-depth`,
        'Compacted depth',
        'Final compacted design depth; review it before confirming.',
        `layers.${index}.compacted_depth`,
        'depth',
        unitSystem,
    );
    depth.input.value = key === 'aggregate_base' ? '4' : '1';
    const confirmed = createCheckbox(
        `paver-${key}-confirmed`,
        'I reviewed and confirm this final compacted depth',
        'Required for sourced and custom inputs; no depth is silently accepted.',
        `layers.${index}.depth_confirmed`,
    );
    const multiplier = createTextField(
        `paver-${key}-multiplier`,
        'Loose-volume multiplier',
        'Enter 1.00 for no increase, or a supplier/site-confirmed multiplier such as 1.15. Do not enter a Proctor percentage.',
        `layers.${index}.loose_volume_multiplier`,
        'e.g., 1.15',
    );
    const waste = createTextField(
        `paver-${key}-waste`,
        'Waste percentage',
        'Applied after loose volume; enter the explicit allowance for this material.',
        `layers.${index}.waste_percentage`,
        'e.g., 5',
    );
    const density = createMeasurementField(
        `paver-${key}-density`,
        'Purchase bulk density (optional)',
        'Use only a supplier-confirmed density for the loose/purchase state.',
        `layers.${index}.purchase_bulk_density`,
        'density',
        unitSystem,
    );
    const densityBasis = createSelectField(
        `paver-${key}-density-basis`,
        'Density basis',
        'Mass calculations require the purchase/loose bulk basis.',
        `layers.${index}.density_basis`,
        [{ value: 'purchase_loose_bulk', label: 'Purchase / loose bulk density' }],
    );
    const purchase = createSelectField(
        `paver-${key}-purchase`,
        'Purchase method',
        'Choose no packaging, bulk volume, bulk mass, volume packages, or mass packages.',
        `layers.${index}.purchase_method`,
        [
            { value: 'none', label: 'Volume estimate only' },
            { value: 'bulk_volume', label: 'Bulk — priced by volume' },
            { value: 'bulk_mass', label: 'Bulk — priced by mass' },
            { value: 'volume_package', label: 'Bag/package — capacity by volume' },
            { value: 'mass_package', label: 'Bag/package — capacity by mass' },
        ],
    );
    const packageVolume = createMeasurementField(
        `paver-${key}-package-volume`,
        'Volume per package',
        'Capacity printed for each bag or package.',
        `layers.${index}.volume_per_package`,
        'volume',
        unitSystem,
    );
    const packageMass = createMeasurementField(
        `paver-${key}-package-mass`,
        'Mass per package',
        'Mass printed for each bag or package.',
        `layers.${index}.mass_per_package`,
        'mass',
        unitSystem,
    );
    const unitPrice = createTextField(
        `paver-${key}-price`,
        'Optional unit price',
        'Price per selected bulk unit or per package, without a currency symbol.',
        `layers.${index}.unit_price`,
    );
    const priceUnit = createSelectField(
        `paver-${key}-price-unit`,
        'Price unit',
        'Must match the selected purchase method.',
        `layers.${index}.price_unit`,
        [{ value: 'package', label: 'Per package' }],
    );
    const currency = createTextField(
        `paver-${key}-currency`,
        'Currency code',
        'Three-letter code such as USD; no exchange-rate conversion occurs.',
        `layers.${index}.currency`,
        'USD',
    );
    currency.input.maxLength = 3;
    const sourceNote = element('p', 'paver-source-note');
    sourceNote.textContent =
        key === 'aggregate_base'
            ? 'Belgard reference: compacted granular aggregate 4–6 in; limited here to ordinary residential patios and walkways.'
            : 'Belgard reference: bedding sand at least 1 in; limited here to ordinary residential patios and walkways.';

    const primary = element('div', 'paver-layer-grid');
    primary.append(material.field, rule.field, depth.field, confirmed.field, multiplier.field, waste.field);
    const optional = element('details', 'paver-layer-advanced');
    const summary = element('summary');
    summary.textContent = 'Density, purchase method, packages, and cost';
    const optionalGrid = element('div', 'paver-layer-grid');
    density.field.dataset.densityField = '';
    densityBasis.field.dataset.densityField = '';
    packageVolume.field.dataset.volumePackageField = '';
    packageMass.field.dataset.massPackageField = '';
    optionalGrid.append(
        density.field,
        densityBasis.field,
        purchase.field,
        packageVolume.field,
        packageMass.field,
        unitPrice.field,
        priceUnit.field,
        currency.field,
    );
    optional.append(summary, optionalGrid);
    card.append(enabled.field, primary, sourceNote, optional);
    host.append(card);

    const result: LayerElements = {
        key,
        card,
        enabled: enabled.input,
        materialLabel: material.input,
        rule: rule.select,
        depth: depth.input,
        depthUnit: depth.unit,
        depthConfirmed: confirmed.input,
        multiplier: multiplier.input,
        waste: waste.input,
        density: density.input,
        densityUnit: density.unit,
        densityBasis: densityBasis.select,
        purchaseMethod: purchase.select,
        packageVolume: packageVolume.input,
        packageVolumeUnit: packageVolume.unit,
        packageMass: packageMass.input,
        packageMassUnit: packageMass.unit,
        unitPrice: unitPrice.input,
        priceUnit: priceUnit.select,
        currency: currency.input,
        sourceNote,
    };
    const sync = (): void =>
        syncLayerControls(result, (result.card.dataset.unitSystem as UnitSystem | undefined) ?? unitSystem);
    enabled.input.addEventListener('change', sync);
    purchase.select.addEventListener('change', sync);
    rule.select.addEventListener('change', () => {
        result.sourceNote.textContent =
            result.rule.value === sourcedRef.key
                ? key === 'aggregate_base'
                    ? 'Belgard reference: compacted granular aggregate 4–6 in; limited here to ordinary residential patios and walkways.'
                    : 'Belgard reference: bedding sand at least 1 in; limited here to ordinary residential patios and walkways.'
                : 'Custom depth: user supplied and unverified; confirm against project-specific requirements.';
    });
    sync();
    return result;
}

function setPriceUnitOptions(layer: LayerElements, unitSystem: UnitSystem): void {
    const method = layer.purchaseMethod.value;
    const units =
        method === 'bulk_volume'
            ? UNIT_OPTIONS.volume[unitSystem]
            : method === 'bulk_mass'
              ? UNIT_OPTIONS.mass[unitSystem]
              : method === 'volume_package' || method === 'mass_package'
                ? ['package']
                : [];
    const current = layer.priceUnit.value;
    layer.priceUnit.replaceChildren();
    for (const unit of units) {
        const option = element('option');
        option.value = unit;
        option.textContent = unit === 'package' ? 'Per package' : `Per ${getUnitDefinition(unit as UnitCode).symbol}`;
        layer.priceUnit.append(option);
    }
    if ([...layer.priceUnit.options].some((option) => option.value === current)) layer.priceUnit.value = current;
}

function syncLayerControls(layer: LayerElements, unitSystem: UnitSystem): void {
    layer.card.dataset.unitSystem = unitSystem;
    const enabled = layer.enabled.checked;
    for (const control of layer.card.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')) {
        if (control !== layer.enabled) control.disabled = !enabled;
    }
    const method = layer.purchaseMethod.value;
    const needsDensity = method === 'bulk_mass' || method === 'mass_package' || layer.density.value.trim() !== '';
    for (const field of layer.card.querySelectorAll<HTMLElement>('[data-density-field]')) field.hidden = !needsDensity;
    for (const field of layer.card.querySelectorAll<HTMLElement>('[data-volume-package-field]'))
        field.hidden = method !== 'volume_package';
    for (const field of layer.card.querySelectorAll<HTMLElement>('[data-mass-package-field]'))
        field.hidden = method !== 'mass_package';
    setPriceUnitOptions(layer, unitSystem);
}

function readLayer(layer: LayerElements): Readonly<Record<string, unknown>> {
    if (!layer.enabled.checked) return { key: layer.key, enabled: false, material_label: layer.materialLabel.value };
    const raw: Record<string, unknown> = {
        key: layer.key,
        enabled: true,
        material_label: layer.materialLabel.value,
        rule_key: layer.rule.value,
        depth_confirmed: layer.depthConfirmed.checked,
        compacted_depth: layer.depth.value,
        compacted_depth_unit: layer.depthUnit.value,
        loose_volume_multiplier: layer.multiplier.value,
        waste_percentage: layer.waste.value,
        purchase_method: layer.purchaseMethod.value,
    };
    if (layer.density.value.trim()) {
        raw.purchase_bulk_density = layer.density.value;
        raw.purchase_bulk_density_unit = layer.densityUnit.value;
        raw.density_basis = layer.densityBasis.value;
    }
    if (layer.purchaseMethod.value === 'volume_package') {
        raw.volume_per_package = layer.packageVolume.value;
        raw.volume_per_package_unit = layer.packageVolumeUnit.value;
    }
    if (layer.purchaseMethod.value === 'mass_package') {
        raw.mass_per_package = layer.packageMass.value;
        raw.mass_per_package_unit = layer.packageMassUnit.value;
    }
    if (layer.unitPrice.value.trim()) raw.unit_price = layer.unitPrice.value;
    if (layer.priceUnit.value) raw.price_unit = layer.priceUnit.value;
    if (layer.currency.value.trim()) raw.currency = layer.currency.value;
    return raw;
}

function displayShoppingQuantity(item: ShoppingListItem, unitSystem: UnitSystem): string {
    const displayUnit: UnitCode =
        item.unit === 'kg' ? (unitSystem === 'imperial' ? 'us_ton' : 'kg') : unitSystem === 'imperial' ? 'yd3' : 'm3';
    const policy = item.unit === 'kg' ? 'volume_practical' : 'volume_practical';
    const required = formatWithPolicy(convertUnit(item.requiredQuantity, item.unit, displayUnit), policy);
    const purchased = formatWithPolicy(convertUnit(item.purchaseQuantity, item.unit, displayUnit), policy);
    return `${required} ${getUnitDefinition(displayUnit).symbol} required · ${purchased} ${getUnitDefinition(displayUnit).symbol} purchased`;
}

function visualizationObjects(value: VisualizationValue | undefined): readonly VisualizationObject[] {
    return Array.isArray(value) &&
        value.every((item) => typeof item === 'object' && item !== null && !Array.isArray(item))
        ? (value as readonly VisualizationObject[])
        : [];
}

function renderCrossSection(container: HTMLElement, data: VisualizationObject): void {
    const section = element('section', 'calculator-result-section paver-cross-section');
    const heading = element('h3');
    heading.textContent = 'Layer cross-section';
    const note = element('p', 'calculator-help');
    note.textContent = 'Not to scale. Text labels and confirmed depths are the authoritative visual values.';
    const figure = element('figure');
    const stack = element('div', 'paver-layer-stack');
    const pavers = element('div', 'paver-cross-layer is-pavers');
    pavers.textContent = 'Pavers / surface (not calculated)';
    stack.append(pavers);
    for (const [index, layer] of visualizationObjects(data.layers).entries()) {
        const block = element('div', `paver-cross-layer ${index === 0 ? 'is-base' : 'is-bedding'}`);
        const label = typeof layer.label === 'string' ? layer.label : 'Material layer';
        const depth =
            typeof layer.compactedDepthDisplay === 'number'
                ? formatWithPolicy(layer.compactedDepthDisplay, 'length_practical')
                : '';
        const unit = typeof layer.compactedDepthUnit === 'string' ? layer.compactedDepthUnit : '';
        block.textContent = `${label} — ${depth} ${unit}`.trim();
        stack.append(block);
    }
    const subgrade = element('div', 'paver-cross-layer is-subgrade');
    subgrade.textContent = 'Prepared subgrade (not calculated)';
    stack.append(subgrade);
    const caption = element('figcaption');
    caption.textContent = 'Enabled material layers, listed from the paver surface down to the subgrade.';
    figure.append(stack, caption);
    const cost = element('p', 'paver-cost-status');
    const status = typeof data.costStatus === 'string' ? data.costStatus.replaceAll('_', ' ') : 'not provided';
    cost.textContent = `Cost status: ${status}.`;
    section.append(heading, note, figure, cost);
    container.append(section);
}

function renderShoppingList(
    container: HTMLElement,
    execution: ReturnType<CalculatorEngine['calculate']>,
    unitSystem: UnitSystem,
): void {
    const section = element('section', 'calculator-result-section paver-shopping-list');
    const heading = element('h3');
    heading.textContent = 'Per-layer shopping list';
    section.append(heading);
    for (const item of execution.viewModel.shoppingList) {
        const row = element('article', 'paver-shopping-line');
        const copy = element('div');
        const label = element('strong');
        label.textContent =
            item.packageCount === undefined ? item.label : `${item.packageCount} packages · ${item.label}`;
        const detail = element('p', 'calculator-help');
        detail.textContent = displayShoppingQuantity(item, unitSystem);
        copy.append(label, detail);
        row.append(copy);
        if (item.estimatedCost) {
            const cost = element('strong');
            cost.textContent = formatMoney(item.estimatedCost);
            row.append(cost);
        }
        section.append(row);
    }
    container.append(section);
}

function renderResult(
    container: HTMLElement,
    execution: ReturnType<CalculatorEngine['calculate']>,
    unitSystem: UnitSystem,
): void {
    container.replaceChildren();
    const header = element('div', 'paver-result-heading');
    const heading = element('h2');
    heading.textContent = execution.viewModel.statusMessage;
    const badge = element('span', 'paver-estimate-badge');
    badge.textContent = 'Material estimate';
    header.append(heading, badge);
    container.append(header);
    appendMetricSections(container, execution.viewModel);
    renderShoppingList(container, execution, unitSystem);
    if (execution.viewModel.visualization) renderCrossSection(container, execution.viewModel.visualization.data);
    appendResultDetails(container, execution.viewModel);
    container.hidden = false;
}

function mount(root: HTMLElement, analytics: CalculatorAnalyticsAdapter): void {
    const engine = createPaverBaseEngine();
    let unitSystem: UnitSystem = PAVER_BASE_DEFINITION.defaultUnitSystem;
    const layout = element('div', 'paver-calculator-grid');
    const formCard = element('div', 'calculator-preview-card');
    const form = element('form', 'calculator-form');
    form.noValidate = true;

    const unitSwitch = element('fieldset', 'calculator-unit-switch');
    const unitLegend = element('legend');
    unitLegend.textContent = 'Unit system';
    unitSwitch.append(unitLegend);
    for (const value of PAVER_BASE_DEFINITION.unitSystems) {
        const label = element('label');
        const radio = element('input');
        radio.type = 'radio';
        radio.name = 'unit_system';
        radio.value = value;
        radio.checked = value === unitSystem;
        label.append(radio, document.createTextNode(value === 'imperial' ? ' Imperial' : ' Metric'));
        unitSwitch.append(label);
    }
    const project = createSelectField(
        'paver-project-type',
        'Project type',
        'Filters reference applicability but does not replace design.',
        'project_type',
        [
            { value: 'patio', label: 'Patio' },
            { value: 'walkway', label: 'Walkway' },
            { value: 'driveway', label: 'Driveway' },
            { value: 'custom', label: 'Custom or other' },
        ],
    );
    const summary = element('div', 'calculator-error-summary');
    summary.id = 'paver-error-summary';
    summary.tabIndex = -1;
    summary.hidden = true;
    form.append(unitSwitch, project.field, summary);

    const includedHost = element('section', 'calculator-collection');
    const included = mountRectangleAreaBuilder(includedHost, {
        fieldKey: 'included_areas',
        heading: 'Included project areas',
        description: 'Add one or more rectangles that receive the enabled layers.',
        itemLabel: 'Area',
        addLabel: 'Add area',
        minItems: 1,
        maxItems: 20,
    });
    const excludedHost = element('section', 'calculator-collection');
    const excluded = mountRectangleAreaBuilder(excludedHost, {
        fieldKey: 'excluded_areas',
        heading: 'Exclusions',
        description: 'Optional full-depth rectangles to subtract.',
        itemLabel: 'Exclusion',
        addLabel: 'Add exclusion',
        minItems: 0,
        maxItems: 20,
    });
    form.append(includedHost, excludedHost);

    const layerSection = element('section', 'paver-layers-section');
    const layerHeading = element('div', 'paver-section-heading');
    const eyebrow = element('p', 'eyebrow');
    eyebrow.textContent = 'Layer model';
    const h2 = element('h2');
    h2.textContent = 'Configure each material independently';
    layerHeading.append(eyebrow, h2);
    const layerList = element('div', 'paver-layer-list');
    layerSection.append(layerHeading, layerList);
    form.append(layerSection);
    const layers = [
        mountLayerCard(layerList, 'aggregate_base', unitSystem),
        mountLayerCard(layerList, 'bedding_layer', unitSystem),
    ];

    const submit = element('button', 'button calculator-submit');
    submit.id = 'paver-calculate';
    submit.type = 'submit';
    submit.textContent = 'Calculate material estimate';
    form.append(submit);
    formCard.append(form);
    const result = element('div', 'calculator-result paver-calculator-result');
    result.setAttribute('aria-live', 'polite');
    result.hidden = true;
    layout.append(formCard, result);
    root.replaceChildren(layout);

    root.querySelectorAll<HTMLDetailsElement>('details.paver-layer-advanced').forEach((details) => {
        details.addEventListener('toggle', () => {
            if (!details.open) return;
            trackAllowedCalculatorEvent(analytics, PAVER_BASE_DEFINITION.analyticsEvents, {
                name: 'advanced_options_opened',
                calculatorKey: PAVER_BASE_DEFINITION.key,
            });
        });
    });

    const restore = (snapshot: { rawInput: Record<string, unknown>; unitSystem: UnitSystem }): void => {
        const raw = snapshot.rawInput;
        unitSystem = snapshot.unitSystem;
        const radio = unitSwitch.querySelector<HTMLInputElement>(`input[value="${unitSystem}"]`);
        if (radio) radio.checked = true;
        project.select.value = savedInputText(raw.project_type);
        included.setRaw(raw.included_areas);
        excluded.setRaw(raw.excluded_areas);
        if (!Array.isArray(raw.layers)) throw new TypeError('Saved layer inputs are invalid.');
        for (const layer of layers) {
            const value = raw.layers.find((candidate) => (candidate as { key?: string }).key === layer.key) as
                Record<string, unknown> | undefined;
            if (!value) continue;
            layer.enabled.checked = value.enabled === true;
            layer.materialLabel.value = savedInputText(value.material_label);
            layer.rule.value = savedInputText(value.rule_key);
            layer.depth.value = savedInputText(value.compacted_depth);
            layer.depthUnit.value = savedInputText(value.compacted_depth_unit, layer.depthUnit.value);
            layer.depthConfirmed.checked = value.depth_confirmed === true;
            layer.multiplier.value = savedInputText(value.loose_volume_multiplier);
            layer.waste.value = savedInputText(value.waste_percentage);
            layer.density.value = savedInputText(value.purchase_bulk_density);
            layer.densityUnit.value = savedInputText(value.purchase_bulk_density_unit, layer.densityUnit.value);
            layer.densityBasis.value = savedInputText(value.density_basis, 'purchase_loose_bulk');
            layer.purchaseMethod.value = savedInputText(value.purchase_method, 'none');
            layer.packageVolume.value = savedInputText(value.volume_per_package);
            layer.packageVolumeUnit.value = savedInputText(
                value.volume_per_package_unit,
                layer.packageVolumeUnit.value,
            );
            layer.packageMass.value = savedInputText(value.mass_per_package);
            layer.packageMassUnit.value = savedInputText(value.mass_per_package_unit, layer.packageMassUnit.value);
            layer.unitPrice.value = savedInputText(value.unit_price);
            layer.currency.value = savedInputText(value.currency);
            syncLayerControls(layer, unitSystem);
            layer.priceUnit.value = savedInputText(value.price_unit, layer.priceUnit.value);
        }
    };
    void initializeProjectEdit(root, restore).catch((error: unknown) => {
        const notice = element('p', 'project-caution');
        notice.textContent = String(error);
        root.prepend(notice);
    });
    restoreSessionForm(root, PAVER_BASE_DEFINITION.key, restore);

    unitSwitch.addEventListener('change', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement) || target.name !== 'unit_system') return;
        const next = target.value as UnitSystem;
        if (next === unitSystem) return;
        included.convertUnitSystem(unitSystem, next);
        excluded.convertUnitSystem(unitSystem, next);
        for (const layer of layers) {
            convertMeasurement(layer.depth, layer.depthUnit, 'depth', next);
            convertMeasurement(layer.density, layer.densityUnit, 'density', next);
            convertMeasurement(layer.packageVolume, layer.packageVolumeUnit, 'volume', next);
            convertMeasurement(layer.packageMass, layer.packageMassUnit, 'mass', next);
            syncLayerControls(layer, next);
        }
        unitSystem = next;
        trackAllowedCalculatorEvent(analytics, PAVER_BASE_DEFINITION.analyticsEvents, {
            name: 'unit_system_changed',
            calculatorKey: PAVER_BASE_DEFINITION.key,
            payload: { unitSystem: next },
        });
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        clearErrors(form, summary);
        trackAllowedCalculatorEvent(analytics, PAVER_BASE_DEFINITION.analyticsEvents, {
            name: 'calculation_started',
            calculatorKey: PAVER_BASE_DEFINITION.key,
            payload: { unitSystem },
        });
        const rawInput = {
            project_type: project.select.value,
            included_areas: included.readRaw(unitSystem),
            excluded_areas: excluded.readRaw(unitSystem),
            layers: layers.map(readLayer),
        };
        const execution = engine.calculate(PAVER_BASE_DEFINITION.key, rawInput, unitSystem);
        if (!execution.result.ok) {
            showErrors(form, summary, execution.result.errors, submit.id);
            result.hidden = true;
            trackAllowedCalculatorEvent(analytics, PAVER_BASE_DEFINITION.analyticsEvents, {
                name: 'calculation_validation_failed',
                calculatorKey: PAVER_BASE_DEFINITION.key,
                payload: {
                    unitSystem,
                    validationErrorCodes: [...new Set(execution.result.errors.map((error) => error.code))],
                },
            });
            return;
        }
        renderResult(result, execution, unitSystem);
        appendProjectResultAction(root, result, PAVER_BASE_DEFINITION, rawInput, unitSystem, execution);
        trackAllowedCalculatorEvent(analytics, PAVER_BASE_DEFINITION.analyticsEvents, {
            name: 'calculation_succeeded',
            calculatorKey: PAVER_BASE_DEFINITION.key,
            payload: { unitSystem },
        });
    });
}

export function mountPaverBaseCalculator(analytics: CalculatorAnalyticsAdapter = DISABLED_CALCULATOR_ANALYTICS): void {
    const root = document.querySelector<HTMLElement>('[data-paver-base-calculator]');
    if (!root) return;
    mount(root, analytics);
    trackAllowedCalculatorEvent(analytics, PAVER_BASE_DEFINITION.analyticsEvents, {
        name: 'calculator_view',
        calculatorKey: PAVER_BASE_DEFINITION.key,
    });
}
