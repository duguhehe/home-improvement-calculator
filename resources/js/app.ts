import type Alpine from 'alpinejs';

import { startAlpine } from './foundation/alpine';
import { configureAnalyticsAndConsent } from './calculator/analytics.ts';

declare global {
    interface Window {
        Alpine: typeof Alpine;
    }
}

const analytics = configureAnalyticsAndConsent();

document.querySelector<HTMLElement>('[data-error-summary]')?.focus();

const initializeAlpine = async (): Promise<void> => {
    const { default: runtime } = await import('alpinejs');
    window.Alpine = runtime;
    startAlpine(runtime);
};

if (document.readyState === 'complete') {
    void initializeAlpine();
} else {
    window.addEventListener('load', () => void initializeAlpine(), { once: true });
}

if (document.querySelector('[data-calculator-preview]')) {
    void import('./calculator/preview/generic-shell.ts').then(({ mountGenericCalculatorPreview }) => {
        mountGenericCalculatorPreview();
    });
}

if (document.querySelector('[data-calculator-key="fence_post_spacing"]')) {
    void import('./calculator/pages/fence-post-spacing.ts').then(({ mountFencePostSpacingCalculator }) => {
        mountFencePostSpacingCalculator(analytics);
    });
}

if (document.querySelector('[data-calculator-key="flooring_box"]')) {
    void import('./calculator/pages/flooring-box.ts').then(({ mountFlooringBoxCalculator }) => {
        mountFlooringBoxCalculator(analytics);
    });
}

if (document.querySelector('[data-calculator-key="drywall_screw"]')) {
    void import('./calculator/pages/drywall-screw.ts').then(({ mountDrywallScrewCalculator }) => {
        mountDrywallScrewCalculator(analytics);
    });
}

if (document.querySelector('[data-calculator-key="paver_base"]')) {
    void import('./calculator/pages/paver-base.ts').then(({ mountPaverBaseCalculator }) => {
        mountPaverBaseCalculator(analytics);
    });
}

if (
    document.querySelector(
        '[data-calculator-key]:not([data-fence-post-spacing-calculator]):not([data-flooring-box-calculator]):not([data-drywall-screw-calculator]):not([data-paver-base-calculator])',
    )
) {
    void import('./calculator/pages/stage-8-generic.ts').then(({ mountStage8Calculators }) =>
        mountStage8Calculators(analytics),
    );
}

if (document.querySelector('[data-project-page]')) {
    void import('./project/page.ts').then(({ mountProjectPage }) => mountProjectPage());
}

if (document.querySelector('[data-share-bootstrap]')) {
    void import('./project/share-bootstrap.ts').then(({ mountShareBootstrap }) => mountShareBootstrap());
}
