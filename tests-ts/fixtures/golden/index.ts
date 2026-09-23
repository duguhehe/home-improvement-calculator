import { FENCE_POST_SPACING_GOLDEN_FIXTURES } from './fence-post-spacing.ts';
import { FLOORING_BOX_GOLDEN_FIXTURES } from './flooring-box.ts';
import { DRYWALL_SCREW_GOLDEN_FIXTURES } from './drywall-screw.ts';
import { STAGE1_DUMMY_GOLDEN_FIXTURES } from './stage1-dummy.ts';
import { PAVER_BASE_GOLDEN_FIXTURES } from './paver-base.ts';
import { STAGE8_LAUNCH_GOLDEN_FIXTURES } from './stage-8-launch.ts';

export const ALL_GOLDEN_FIXTURES = [
    ...STAGE1_DUMMY_GOLDEN_FIXTURES,
    ...FENCE_POST_SPACING_GOLDEN_FIXTURES,
    ...FLOORING_BOX_GOLDEN_FIXTURES,
    ...DRYWALL_SCREW_GOLDEN_FIXTURES,
    ...PAVER_BASE_GOLDEN_FIXTURES,
    ...STAGE8_LAUNCH_GOLDEN_FIXTURES,
] as const;
