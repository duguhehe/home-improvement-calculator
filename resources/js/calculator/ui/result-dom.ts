import type { CalculatorResultViewModel } from '../result-view-model.ts';
import { element } from './calculator-dom.ts';

export function appendMetricSections(container: HTMLElement, viewModel: CalculatorResultViewModel): void {
    viewModel.sections.forEach((section) => {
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
}

export function appendResultDetails(container: HTMLElement, viewModel: CalculatorResultViewModel): void {
    if (viewModel.warnings.length > 0) {
        const warnings = element('section', 'calculator-result-section');
        const title = element('h3');
        title.textContent = 'Warnings';
        const list = element('ul', 'calculator-message-list');
        viewModel.warnings.forEach((warning) => {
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
    viewModel.steps.forEach((step) => {
        const item = element('li');
        item.textContent = step;
        steps.append(item);
    });
    const assumptions = element('ul');
    viewModel.assumptions.forEach((assumption) => {
        const item = element('li');
        item.textContent = assumption;
        assumptions.append(item);
    });
    notes.append(notesTitle, steps, assumptions);
    container.append(notes);
    const provenance = element('p', 'calculator-provenance');
    provenance.textContent = `Formula provenance: ${viewModel.provenanceLabel}`;
    container.append(provenance);
}
