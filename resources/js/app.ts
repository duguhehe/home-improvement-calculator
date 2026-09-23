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

if (document.querySelector('[data-calculator-key="fence_post_spacing"]')) {
    void import('./calculator/pages/fence-post-spacing.ts').then(({ mountFencePostSpacingCalculator }) => {
        mountFencePostSpacingCalculator();
    });
}

if (document.querySelector('[data-calculator-key="flooring_box"]')) {
    void import('./calculator/pages/flooring-box.ts').then(({ mountFlooringBoxCalculator }) => {
        mountFlooringBoxCalculator();
    });
}

if (document.querySelector('[data-calculator-key="drywall_screw"]')) {
    void import('./calculator/pages/drywall-screw.ts').then(({ mountDrywallScrewCalculator }) => {
        mountDrywallScrewCalculator();
    });
}

if (document.querySelector('[data-calculator-key="paver_base"]')) {
    void import('./calculator/pages/paver-base.ts').then(({ mountPaverBaseCalculator }) => {
        mountPaverBaseCalculator();
    });
}

if (document.querySelector('[data-project-page]')) {
    void import('./project/page.ts').then(({ mountProjectPage }) => mountProjectPage());
}

if (document.querySelector('[data-share-bootstrap]')) {
    void import('./project/share-bootstrap.ts').then(({ mountShareBootstrap }) => mountShareBootstrap());
}
