import { STAGE1_DUMMY_DEFINITION } from './definitions/stage1-dummy.ts';
import { STAGE1_DUMMY_FORMULA } from './formulas/stage1-dummy.ts';

export const CALCULATOR_DEFINITIONS = [STAGE1_DUMMY_DEFINITION] as const;
export const FORMULA_PLUGINS = [STAGE1_DUMMY_FORMULA] as const;
