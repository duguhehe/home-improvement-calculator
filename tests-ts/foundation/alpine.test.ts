import { describe, expect, it, vi } from 'vitest';

import { startAlpine } from '../../resources/js/foundation/alpine';

describe('Alpine bootstrap', () => {
    it('starts the supplied runtime once', () => {
        const start = vi.fn();

        startAlpine({ start });

        expect(start).toHaveBeenCalledOnce();
    });
});
