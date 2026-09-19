import Alpine from 'alpinejs';

import { startAlpine } from './foundation/alpine';

declare global {
    interface Window {
        Alpine: typeof Alpine;
    }
}

window.Alpine = Alpine;

startAlpine(Alpine);

if (document.querySelector('[data-calculator-preview]')) {
    void import('./calculator/preview/generic-shell.ts').then(({ mountGenericCalculatorPreview }) => {
        mountGenericCalculatorPreview();
    });
}

if (document.querySelector('[data-fence-post-spacing-calculator]')) {
    void import('./calculator/pages/fence-post-spacing.ts').then(({ mountFencePostSpacingCalculator }) => {
        mountFencePostSpacingCalculator();
    });
}

if (document.querySelector('[data-flooring-box-calculator]')) {
    void import('./calculator/pages/flooring-box.ts').then(({ mountFlooringBoxCalculator }) => {
        mountFlooringBoxCalculator();
    });
}

if (document.querySelector('[data-drywall-screw-calculator]')) {
    void import('./calculator/pages/drywall-screw.ts').then(({ mountDrywallScrewCalculator }) => {
        mountDrywallScrewCalculator();
    });
}

if (document.querySelector('[data-paver-base-calculator]')) {
    void import('./calculator/pages/paver-base.ts').then(({ mountPaverBaseCalculator }) => {
        mountPaverBaseCalculator();
    });
}
