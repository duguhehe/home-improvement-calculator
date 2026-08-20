import type { FieldError } from '../contracts.ts';

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
    const created = document.createElement(tag);
    if (className) {
        created.className = className;
    }
    return created;
}

export function inputHelp(id: string, text: string): HTMLParagraphElement {
    const help = element('p', 'calculator-help');
    help.id = `${id}-help`;
    help.textContent = text;
    return help;
}

export function fieldError(id: string): HTMLParagraphElement {
    const error = element('p', 'calculator-field-error');
    error.id = `${id}-error`;
    error.hidden = true;
    return error;
}

function associatedControl(form: HTMLFormElement, path: string): HTMLElement | null {
    const controls = [...form.querySelectorAll<HTMLElement>('[data-field-path]')];
    return (
        controls.find((control) => control.dataset.fieldPath === path) ??
        controls
            .filter((control) => path.startsWith(`${control.dataset.fieldPath ?? ''}.`))
            .sort((left, right) => (right.dataset.fieldPath?.length ?? 0) - (left.dataset.fieldPath?.length ?? 0))[0] ??
        controls.find((control) => control.dataset.fieldPath?.startsWith(`${path}.`)) ??
        null
    );
}

export function clearErrors(form: HTMLFormElement, summary: HTMLElement): void {
    summary.hidden = true;
    summary.replaceChildren();
    for (const control of form.querySelectorAll<HTMLElement>('[aria-invalid="true"]')) {
        control.removeAttribute('aria-invalid');
        if (control.dataset.baseDescribedBy !== undefined) {
            const baseDescription = control.dataset.baseDescribedBy;
            if (baseDescription === '') {
                control.removeAttribute('aria-describedby');
            } else {
                control.setAttribute('aria-describedby', baseDescription);
            }
            delete control.dataset.baseDescribedBy;
        }
    }
    for (const error of form.querySelectorAll<HTMLElement>('.calculator-field-error')) {
        error.hidden = true;
        error.textContent = '';
    }
}

export function showErrors(
    form: HTMLFormElement,
    summary: HTMLElement,
    errors: readonly FieldError[],
    fallbackId: string,
): void {
    clearErrors(form, summary);
    const heading = element('p');
    heading.textContent = 'Please correct the following:';
    const list = element('ul');
    errors.forEach((error) => {
        const item = element('li');
        const link = element('a');
        const control = associatedControl(form, error.field);
        link.href = control?.id ? `#${control.id}` : `#${fallbackId}`;
        link.textContent = error.message;
        item.append(link);
        list.append(item);
        if (control) {
            control.setAttribute('aria-invalid', 'true');
            const inline = control.parentElement?.querySelector<HTMLElement>('.calculator-field-error');
            if (inline) {
                const describedBy = control.getAttribute('aria-describedby') ?? '';
                control.dataset.baseDescribedBy = describedBy;
                control.setAttribute('aria-describedby', [describedBy, inline.id].filter(Boolean).join(' '));
                inline.textContent = error.message;
                inline.hidden = false;
            }
        }
    });
    summary.append(heading, list);
    summary.hidden = false;
    summary.focus();
}
