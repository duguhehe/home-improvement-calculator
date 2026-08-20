import Alpine from 'alpinejs';

import { startAlpine } from './foundation/alpine';

declare global {
    interface Window {
        Alpine: typeof Alpine;
    }
}

window.Alpine = Alpine;

startAlpine(Alpine);
