import {
    DISABLED_CALCULATOR_ANALYTICS,
    trackAllowedCalculatorEvent,
    type CalculatorAnalyticsAdapter,
} from '../analytics.ts';
import type { FieldError, UnitSystem } from '../contracts.ts';
import { FENCE_POST_SPACING_DEFINITION } from '../definitions/fence-post-spacing.ts';
import { CalculatorEngine } from '../engine.ts';
import { parseFeetInches } from '../feet-inches.ts';
import { LINEAR_EQUAL_SPACING_FORMULA } from '../formulas/linear-equal-spacing-v1.ts';
import { DefinitionRegistry, FormulaRegistry } from '../registry.ts';
import { fromSi, toSi } from '../units.ts';
import { parseFiniteDecimal } from '../validation.ts';
import { createFencePostSpacingVisualizationViewModel } from '../visualizations/fence-post-spacing.ts';

type PreservedSegment = Readonly<{
    length: string;
    sharedStart: boolean;
    reservedSpans: string;
    fixedPositions: string;
}>;

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

function createFencePostSpacingEngine(): CalculatorEngine {
    const definitions = new DefinitionRegistry();
    const formulas = new FormulaRegistry();
    definitions.register(FENCE_POST_SPACING_DEFINITION);
    formulas.register(LINEAR_EQUAL_SPACING_FORMULA);
    return new CalculatorEngine(definitions, formulas);
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
    const created = document.createElement(tag);
    if (className) {
        created.className = className;
    }
    return created;
}

function svgElement<K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] {
    return document.createElementNS(SVG_NAMESPACE, tag);
}

function inputHelp(id: string, text: string): HTMLParagraphElement {
    const help = element('p', 'calculator-help');
    help.id = `${id}-help`;
    help.textContent = text;
    return help;
}

function fieldError(id: string): HTMLParagraphElement {
    const error = element('p', 'calculator-field-error');
    error.id = `${id}-error`;
    error.hidden = true;
    return error;
}

function inputLengthToMetres(raw: string, unitSystem: UnitSystem): number | null {
    if (raw.trim() === '') {
        return null;
    }
    if (unitSystem === 'imperial') {
        const parsed = parseFeetInches(raw);
        return parsed.ok ? parsed.metres : null;
    }
    const numeric = parseFiniteDecimal(raw);
    return numeric === null ? null : toSi(numeric, 'm');
}

function metresToInput(metres: number, unitSystem: UnitSystem): string {
    if (unitSystem === 'metric') {
        return String(Number(fromSi(metres, 'm').toFixed(6)));
    }
    const totalInches = fromSi(metres, 'in');
    let feet = Math.floor(totalInches / 12);
    let inches = Number((totalInches - feet * 12).toFixed(6));
    if (inches >= 12) {
        feet += 1;
        inches = 0;
    }
    return `${feet} ft ${inches} in`;
}

function convertLine(raw: string, from: UnitSystem, to: UnitSystem): string {
    const metres = inputLengthToMetres(raw.trim(), from);
    return metres === null ? raw : metresToInput(metres, to);
}

function convertMultiline(raw: string, from: UnitSystem, to: UnitSystem, reserved: boolean): string {
    return raw
        .split(/\r?\n/)
        .map((line) => {
            if (!reserved || line.trim() === '') {
                return convertLine(line, from, to);
            }
            const [start, width, ...rest] = line.split('|');
            if (start === undefined || width === undefined || rest.length > 0) {
                return line;
            }
            return `${convertLine(start, from, to)} | ${convertLine(width, from, to)}`;
        })
        .join('\n');
}

function createSegmentCard(index: number, value?: PreservedSegment): HTMLElement {
    const card = element('article', 'fence-segment-card');
    card.dataset.segment = String(index);

    const header = element('div', 'fence-segment-header');
    const heading = element('h3');
    heading.textContent = `Fence run ${index + 1}`;
    header.append(heading);
    if (index > 0) {
        const remove = element('button', 'fence-text-button');
        remove.type = 'button';
        remove.dataset.removeSegment = '';
        remove.textContent = 'Remove run';
        header.append(remove);
    }
    card.append(header);

    const lengthId = `fence-segment-${index}-length`;
    const lengthField = element('div', 'calculator-field');
    const lengthLabel = element('label', 'calculator-label');
    lengthLabel.htmlFor = lengthId;
    lengthLabel.textContent = 'Run length';
    const lengthHelp = inputHelp(
        lengthId,
        'Measure along the centerline. Imperial entries must identify feet or inches explicitly.',
    );
    const lengthInput = element('input', 'calculator-control');
    lengthInput.id = lengthId;
    lengthInput.name = `segment_${index}_length`;
    lengthInput.type = 'text';
    lengthInput.inputMode = 'text';
    lengthInput.required = true;
    lengthInput.value = value?.length ?? '';
    lengthInput.placeholder = 'e.g., 24 ft 6 in';
    lengthInput.dataset.fieldPath = `segments.${index}.length`;
    lengthInput.setAttribute('aria-describedby', lengthHelp.id);
    lengthField.append(lengthLabel, lengthHelp, lengthInput, fieldError(lengthId));
    card.append(lengthField);

    if (index > 0) {
        const sharedId = `fence-segment-${index}-shared`;
        const sharedField = element('label', 'fence-check-field');
        const checkbox = element('input');
        checkbox.id = sharedId;
        checkbox.type = 'checkbox';
        checkbox.checked = value?.sharedStart ?? false;
        checkbox.dataset.fieldPath = `segments.${index}.shared_start`;
        const copy = element('span');
        const strong = element('strong');
        strong.textContent = 'Share the previous run’s ending corner post';
        const small = element('small');
        small.textContent = 'Counts the joined endpoint once as a physical corner post.';
        copy.append(strong, small);
        sharedField.append(checkbox, copy);
        card.append(sharedField);
    }

    const advanced = element('details', 'fence-advanced');
    advanced.dataset.advanced = '';
    const summary = element('summary');
    summary.textContent = 'Advanced: gates, obstacles, and fixed posts';
    advanced.append(summary);

    const reservedId = `fence-segment-${index}-reserved`;
    const reservedField = element('div', 'calculator-field');
    const reservedLabel = element('label', 'calculator-label');
    reservedLabel.htmlFor = reservedId;
    reservedLabel.textContent = 'Reserved spans';
    const reservedHelp = inputHelp(
        reservedId,
        'Optional. Enter one span per line as start | width, for example 13 ft | 4 ft.',
    );
    const reservedInput = element('textarea', 'calculator-control fence-multiline-control');
    reservedInput.id = reservedId;
    reservedInput.rows = 3;
    reservedInput.value = value?.reservedSpans ?? '';
    reservedInput.dataset.fieldPath = `segments.${index}.reserved_spans`;
    reservedInput.setAttribute('aria-describedby', reservedHelp.id);
    reservedField.append(reservedLabel, reservedHelp, reservedInput, fieldError(reservedId));

    const fixedId = `fence-segment-${index}-fixed`;
    const fixedField = element('div', 'calculator-field');
    const fixedLabel = element('label', 'calculator-label');
    fixedLabel.htmlFor = fixedId;
    fixedLabel.textContent = 'Fixed post positions';
    const fixedHelp = inputHelp(
        fixedId,
        'Optional. Enter one measured position per line, always measured from the start of this run.',
    );
    const fixedInput = element('textarea', 'calculator-control fence-multiline-control');
    fixedInput.id = fixedId;
    fixedInput.rows = 3;
    fixedInput.value = value?.fixedPositions ?? '';
    fixedInput.dataset.fieldPath = `segments.${index}.fixed_positions`;
    fixedInput.setAttribute('aria-describedby', fixedHelp.id);
    fixedField.append(fixedLabel, fixedHelp, fixedInput, fieldError(fixedId));
    advanced.append(reservedField, fixedField);
    card.append(advanced);

    return card;
}

function readSegments(list: HTMLElement): readonly PreservedSegment[] {
    return [...list.querySelectorAll<HTMLElement>('[data-segment]')].map((card) => ({
        length: card.querySelector<HTMLInputElement>('[name$="_length"]')?.value ?? '',
        sharedStart: card.querySelector<HTMLInputElement>('[data-field-path$="shared_start"]')?.checked ?? false,
        reservedSpans: card.querySelector<HTMLTextAreaElement>('[data-field-path$="reserved_spans"]')?.value ?? '',
        fixedPositions: card.querySelector<HTMLTextAreaElement>('[data-field-path$="fixed_positions"]')?.value ?? '',
    }));
}

function parsedReservedSpans(value: string): readonly Readonly<{ start: string; width: string }>[] {
    return value
        .split(/\r?\n/)
        .filter((line) => line.trim() !== '')
        .map((line) => {
            const parts = line.split('|');
            return {
                start: (parts[0] ?? '').trim(),
                width: parts.length === 2 ? (parts[1] ?? '').trim() : '',
            };
        });
}

function parsedFixedPositions(value: string): readonly string[] {
    return value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line !== '');
}

function rawInput(
    form: HTMLFormElement,
    segmentList: HTMLElement,
    unitSystem: UnitSystem,
): Readonly<Record<string, unknown>> {
    const segments = readSegments(segmentList).map((segment) => ({
        length: segment.length,
        unit: unitSystem === 'imperial' ? 'ft' : 'm',
        shared_start: segment.sharedStart,
        reserved_spans: parsedReservedSpans(segment.reservedSpans),
        fixed_positions: parsedFixedPositions(segment.fixedPositions),
    }));
    const maximumSpacing = form.elements.namedItem('maximum_spacing');
    const includeEndPosts = form.elements.namedItem('include_end_posts');
    return {
        segments,
        maximum_spacing: maximumSpacing instanceof HTMLInputElement ? maximumSpacing.value : '',
        maximum_spacing_unit: unitSystem === 'imperial' ? 'ft' : 'm',
        include_end_posts: includeEndPosts instanceof HTMLInputElement && includeEndPosts.checked,
    };
}

function associatedControl(form: HTMLFormElement, path: string): HTMLElement | null {
    const controls = [...form.querySelectorAll<HTMLElement>('[data-field-path]')];
    return (
        controls.find((control) => control.dataset.fieldPath === path) ??
        controls
            .filter((control) => path.startsWith(`${control.dataset.fieldPath ?? ''}.`))
            .sort((left, right) => (right.dataset.fieldPath?.length ?? 0) - (left.dataset.fieldPath?.length ?? 0))[0] ??
        null
    );
}

function clearErrors(form: HTMLFormElement, summary: HTMLElement): void {
    summary.hidden = true;
    summary.replaceChildren();
    for (const control of form.querySelectorAll<HTMLElement>('[aria-invalid="true"]')) {
        control.removeAttribute('aria-invalid');
    }
    for (const error of form.querySelectorAll<HTMLElement>('.calculator-field-error')) {
        error.hidden = true;
        error.textContent = '';
    }
}

function showErrors(form: HTMLFormElement, summary: HTMLElement, errors: readonly FieldError[]): void {
    clearErrors(form, summary);
    const heading = element('p');
    heading.textContent = 'Please correct the following:';
    const list = element('ul');
    errors.forEach((error) => {
        const item = element('li');
        const link = element('a');
        const control = associatedControl(form, error.field);
        link.href = control?.id ? `#${control.id}` : '#fence-segments';
        link.textContent = error.message;
        item.append(link);
        list.append(item);
        if (control) {
            control.setAttribute('aria-invalid', 'true');
            const inline = control.parentElement?.querySelector<HTMLElement>('.calculator-field-error');
            if (inline) {
                inline.textContent = error.message;
                inline.hidden = false;
            }
        }
    });
    summary.append(heading, list);
    summary.hidden = false;
    summary.focus();
}

function renderVisualization(
    container: HTMLElement,
    rendererKey: string,
    data: Parameters<typeof createFencePostSpacingVisualizationViewModel>[1],
    unitSystem: UnitSystem,
): void {
    const viewModel = createFencePostSpacingVisualizationViewModel(rendererKey, data, unitSystem);
    const heading = element('h3');
    heading.textContent = 'Post layout';
    const maximum = element('p', 'calculator-help');
    maximum.textContent = `Selected maximum: ${viewModel.maximumSpacingLabel}`;
    container.append(heading, maximum);

    viewModel.segments.forEach((segment) => {
        const section = element('section', 'fence-layout-segment');
        const title = element('h4');
        title.textContent = `Run ${segment.number}: ${segment.lengthLabel}${segment.sharedStart ? ' · shared corner start' : ''}`;
        const svg = svgElement('svg');
        const titleId = `fence-layout-title-${segment.number}`;
        const descriptionId = `fence-layout-description-${segment.number}`;
        svg.setAttribute('viewBox', '0 0 100 32');
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-labelledby', `${titleId} ${descriptionId}`);
        const svgTitle = svgElement('title');
        svgTitle.id = titleId;
        svgTitle.textContent = `Fence run ${segment.number} post layout`;
        const description = svgElement('desc');
        description.id = descriptionId;
        description.textContent = `Post positions from the run start: ${segment.positionSummary}.`;
        const line = svgElement('line');
        line.setAttribute('x1', '5');
        line.setAttribute('x2', '95');
        line.setAttribute('y1', '17');
        line.setAttribute('y2', '17');
        line.setAttribute('class', 'fence-layout-line');
        svg.append(svgTitle, description, line);
        segment.reservedSpans.forEach((span) => {
            const block = svgElement('rect');
            block.setAttribute('x', String(5 + span.startPercent * 0.9));
            block.setAttribute('y', '12');
            block.setAttribute('width', String(Math.max(0.5, span.widthPercent * 0.9)));
            block.setAttribute('height', '10');
            block.setAttribute('class', 'fence-layout-reserved');
            svg.append(block);
        });
        segment.posts.forEach((post) => {
            const marker = svgElement('circle');
            marker.setAttribute('cx', String(5 + post.offsetPercent * 0.9));
            marker.setAttribute('cy', '17');
            marker.setAttribute('r', '1.6');
            marker.setAttribute('class', 'fence-layout-post');
            svg.append(marker);
        });
        section.append(title, svg);

        const table = element('table', 'fence-spacing-table');
        const caption = element('caption');
        caption.textContent = `Equalized free spans for run ${segment.number}`;
        const head = element('thead');
        head.innerHTML =
            '<tr><th scope="col">Measured span</th><th scope="col">Intervals</th><th scope="col">Actual spacing</th></tr>';
        const body = element('tbody');
        segment.spacingSpans.forEach((span) => {
            const row = element('tr');
            const range = element('td');
            range.textContent = span.rangeLabel;
            const intervals = element('td');
            intervals.textContent = String(span.intervalCount);
            const spacing = element('td');
            spacing.textContent = span.spacingLabel;
            row.append(range, intervals, spacing);
            body.append(row);
        });
        table.append(caption, head, body);
        section.append(table);
        const positions = element('details', 'fence-position-list');
        const positionsSummary = element('summary');
        positionsSummary.textContent = `${segment.posts.length} ordered post positions`;
        const positionsCopy = element('p');
        positionsCopy.textContent = segment.positionSummary;
        positions.append(positionsSummary, positionsCopy);
        section.append(positions);
        container.append(section);
    });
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
    execution.viewModel.sections.forEach((section) => {
        const block = element('section', 'calculator-result-section');
        const title = element('h3');
        title.textContent = section.title;
        block.append(title);
        section.metrics.forEach((metric) => {
            const row = element('p', 'calculator-result-metric');
            const label = element('span');
            label.textContent = metric.label;
            const value = element('strong');
            value.textContent = `${metric.value} ${metric.unit}`.trim();
            row.append(label, value);
            block.append(row);
        });
        container.append(block);
    });

    const visualization = execution.viewModel.visualization;
    if (visualization) {
        const block = element('section', 'calculator-result-section fence-layout');
        renderVisualization(block, visualization.rendererKey, visualization.data, unitSystem);
        container.append(block);
    }
    if (execution.viewModel.warnings.length > 0) {
        const warnings = element('section', 'calculator-result-section');
        const title = element('h3');
        title.textContent = 'Warnings';
        const list = element('ul', 'calculator-message-list');
        execution.viewModel.warnings.forEach((warning) => {
            const item = element('li', `is-${warning.severity}`);
            item.textContent = warning.message;
            list.append(item);
        });
        warnings.append(title, list);
        container.append(warnings);
    }
    const notes = element('section', 'calculator-result-section calculator-result-notes');
    const notesTitle = element('h3');
    notesTitle.textContent = 'Method and assumptions';
    const steps = element('ol');
    execution.viewModel.steps.forEach((step) => {
        const item = element('li');
        item.textContent = step;
        steps.append(item);
    });
    const assumptions = element('ul');
    execution.viewModel.assumptions.forEach((assumption) => {
        const item = element('li');
        item.textContent = assumption;
        assumptions.append(item);
    });
    notes.append(notesTitle, steps, assumptions);
    container.append(notes);
    const provenance = element('p', 'calculator-provenance');
    provenance.textContent = `Formula provenance: ${execution.viewModel.provenanceLabel}`;
    container.append(provenance);
    container.hidden = false;
}

function mount(root: HTMLElement, analytics: CalculatorAnalyticsAdapter): void {
    const engine = createFencePostSpacingEngine();
    let unitSystem: UnitSystem = FENCE_POST_SPACING_DEFINITION.defaultUnitSystem;
    const layout = element('div', 'fence-calculator-grid');
    const formCard = element('div', 'calculator-preview-card');
    const form = element('form', 'calculator-form');
    form.noValidate = true;

    const unitSwitch = element('fieldset', 'calculator-unit-switch');
    const unitLegend = element('legend');
    unitLegend.textContent = 'Unit system';
    unitSwitch.append(unitLegend);
    FENCE_POST_SPACING_DEFINITION.unitSystems.forEach((system) => {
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

    const segmentHeading = element('div', 'fence-segments-heading');
    const segmentTitle = element('div');
    const segmentTitleHeading = element('h2');
    segmentTitleHeading.id = 'fence-segments';
    segmentTitleHeading.textContent = 'Fence runs';
    const segmentCopy = element('p', 'calculator-help');
    segmentCopy.textContent = 'Add up to 20 straight runs. Connected runs can share a corner post.';
    segmentTitle.append(segmentTitleHeading, segmentCopy);
    const addSegment = element('button', 'button fence-add-button');
    addSegment.type = 'button';
    addSegment.textContent = 'Add fence run';
    segmentHeading.append(segmentTitle, addSegment);
    const segmentList = element('div', 'fence-segment-list');

    const renderSegments = (values: readonly PreservedSegment[]): void => {
        segmentList.replaceChildren(...values.map((value, index) => createSegmentCard(index, value)));
        addSegment.disabled = values.length >= 20;
    };
    renderSegments([{ length: '', sharedStart: false, reservedSpans: '', fixedPositions: '' }]);

    const spacingId = 'fence-maximum-spacing';
    const spacingField = element('div', 'calculator-field fence-primary-field');
    const spacingLabel = element('label', 'calculator-label');
    spacingLabel.htmlFor = spacingId;
    spacingLabel.textContent = 'Maximum post spacing';
    const spacingHelp = inputHelp(spacingId, 'Choose the project maximum; the result will not exceed it.');
    const spacingInput = element('input', 'calculator-control');
    spacingInput.id = spacingId;
    spacingInput.name = 'maximum_spacing';
    spacingInput.type = 'text';
    spacingInput.inputMode = 'text';
    spacingInput.required = true;
    spacingInput.placeholder = 'e.g., 8 ft';
    spacingInput.dataset.fieldPath = 'maximum_spacing';
    spacingInput.setAttribute('aria-describedby', spacingHelp.id);
    spacingField.append(spacingLabel, spacingHelp, spacingInput, fieldError(spacingId));

    const includeField = element('label', 'fence-check-field');
    const includeInput = element('input');
    includeInput.type = 'checkbox';
    includeInput.name = 'include_end_posts';
    includeInput.checked = true;
    includeInput.dataset.fieldPath = 'include_end_posts';
    const includeCopy = element('span');
    const includeStrong = element('strong');
    includeStrong.textContent = 'Include terminal end posts in the total';
    const includeSmall = element('small');
    includeSmall.textContent = 'Clear this only when terminal posts already exist and should not be counted.';
    includeCopy.append(includeStrong, includeSmall);
    includeField.append(includeInput, includeCopy);

    const submit = element('button', 'button calculator-submit');
    submit.type = 'submit';
    submit.textContent = 'Calculate post layout';
    form.append(unitSwitch, summary, segmentHeading, segmentList, spacingField, includeField, submit);
    formCard.append(form);

    const result = element('section', 'calculator-result fence-calculator-result');
    result.hidden = true;
    result.setAttribute('aria-live', 'polite');
    layout.append(formCard, result);
    root.replaceChildren(layout);

    addSegment.addEventListener('click', () => {
        const values = readSegments(segmentList);
        if (values.length < 20) {
            renderSegments([...values, { length: '', sharedStart: false, reservedSpans: '', fixedPositions: '' }]);
        }
    });
    segmentList.addEventListener('click', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLButtonElement) || !target.matches('[data-remove-segment]')) {
            return;
        }
        const card = target.closest<HTMLElement>('[data-segment]');
        const index = card ? Number(card.dataset.segment) : -1;
        const values = readSegments(segmentList);
        if (index >= 0 && values.length > 1) {
            renderSegments(values.filter((_, candidateIndex) => candidateIndex !== index));
        }
    });
    segmentList.addEventListener(
        'toggle',
        (event) => {
            const target = event.target;
            if (target instanceof HTMLDetailsElement && target.open) {
                trackAllowedCalculatorEvent(analytics, FENCE_POST_SPACING_DEFINITION.analyticsEvents, {
                    name: 'advanced_options_opened',
                    calculatorKey: FENCE_POST_SPACING_DEFINITION.key,
                });
            }
        },
        true,
    );

    unitSwitch.addEventListener('change', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement) || target.name !== 'unit_system') {
            return;
        }
        const next = target.value as UnitSystem;
        const converted = readSegments(segmentList).map((segment) => ({
            ...segment,
            length: convertLine(segment.length, unitSystem, next),
            reservedSpans: convertMultiline(segment.reservedSpans, unitSystem, next, true),
            fixedPositions: convertMultiline(segment.fixedPositions, unitSystem, next, false),
        }));
        spacingInput.value = convertLine(spacingInput.value, unitSystem, next);
        unitSystem = next;
        spacingInput.placeholder = next === 'imperial' ? 'e.g., 8 ft' : 'e.g., 2.4';
        renderSegments(converted);
        result.hidden = true;
        trackAllowedCalculatorEvent(analytics, FENCE_POST_SPACING_DEFINITION.analyticsEvents, {
            name: 'unit_system_changed',
            calculatorKey: FENCE_POST_SPACING_DEFINITION.key,
            payload: { unitSystem: next },
        });
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        trackAllowedCalculatorEvent(analytics, FENCE_POST_SPACING_DEFINITION.analyticsEvents, {
            name: 'calculation_started',
            calculatorKey: FENCE_POST_SPACING_DEFINITION.key,
        });
        const execution = engine.calculate(
            FENCE_POST_SPACING_DEFINITION.key,
            rawInput(form, segmentList, unitSystem),
            unitSystem,
        );
        if (!execution.result.ok) {
            showErrors(form, summary, execution.viewModel.errors);
            result.hidden = true;
            trackAllowedCalculatorEvent(analytics, FENCE_POST_SPACING_DEFINITION.analyticsEvents, {
                name: 'calculation_validation_failed',
                calculatorKey: FENCE_POST_SPACING_DEFINITION.key,
            });
            return;
        }
        clearErrors(form, summary);
        renderResult(result, execution, unitSystem);
        trackAllowedCalculatorEvent(analytics, FENCE_POST_SPACING_DEFINITION.analyticsEvents, {
            name: 'calculation_succeeded',
            calculatorKey: FENCE_POST_SPACING_DEFINITION.key,
        });
    });

    trackAllowedCalculatorEvent(analytics, FENCE_POST_SPACING_DEFINITION.analyticsEvents, {
        name: 'calculator_view',
        calculatorKey: FENCE_POST_SPACING_DEFINITION.key,
    });
}

export function mountFencePostSpacingCalculator(
    analytics: CalculatorAnalyticsAdapter = DISABLED_CALCULATOR_ANALYTICS,
): void {
    const root = document.querySelector<HTMLElement>('[data-fence-post-spacing-calculator]');
    if (root) {
        mount(root, analytics);
    }
}
