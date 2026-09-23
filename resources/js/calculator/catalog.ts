import { FENCE_POST_SPACING_DEFINITION } from './definitions/fence-post-spacing.ts';
import { FLOORING_BOX_DEFINITION } from './definitions/flooring-box.ts';
import { DRYWALL_SCREW_DEFINITION } from './definitions/drywall-screw.ts';
import { PAVER_BASE_DEFINITION } from './definitions/paver-base.ts';
import { STAGE1_DUMMY_DEFINITION } from './definitions/stage1-dummy.ts';
import { STAGE8_CALCULATOR_DEFINITIONS } from './definitions/stage-8-launch.ts';
import { LINEAR_EQUAL_SPACING_FORMULA } from './formulas/linear-equal-spacing-v1.ts';
import { COVERAGE_PACKAGE_FORMULA } from './formulas/coverage-package-v1.ts';
import { FASTENER_GRID_FORMULA } from './formulas/fastener-grid-v1.ts';
import { LAYER_VOLUME_FORMULA } from './formulas/layer-volume-v1.ts';
import { STAGE1_DUMMY_FORMULA } from './formulas/stage1-dummy.ts';

export const CALCULATOR_DEFINITIONS = [
    STAGE1_DUMMY_DEFINITION,
    FENCE_POST_SPACING_DEFINITION,
    FLOORING_BOX_DEFINITION,
    DRYWALL_SCREW_DEFINITION,
    PAVER_BASE_DEFINITION,
    ...STAGE8_CALCULATOR_DEFINITIONS,
] as const;
export const FORMULA_PLUGINS = [
    STAGE1_DUMMY_FORMULA,
    LINEAR_EQUAL_SPACING_FORMULA,
    COVERAGE_PACKAGE_FORMULA,
    FASTENER_GRID_FORMULA,
    LAYER_VOLUME_FORMULA,
] as const;
