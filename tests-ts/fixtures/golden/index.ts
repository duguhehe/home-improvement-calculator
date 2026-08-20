import { FENCE_POST_SPACING_GOLDEN_FIXTURES } from './fence-post-spacing.ts';
import { STAGE1_DUMMY_GOLDEN_FIXTURES } from './stage1-dummy.ts';

export const ALL_GOLDEN_FIXTURES = [...STAGE1_DUMMY_GOLDEN_FIXTURES, ...FENCE_POST_SPACING_GOLDEN_FIXTURES] as const;
