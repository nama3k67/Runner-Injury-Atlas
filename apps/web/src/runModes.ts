import { type KneeSimulation, runModeSchema } from '@atlas/content-schema';

/** The running modes; `manual` is the knee slider, not a mode with a button (#147). */
export const GAIT_MODES = runModeSchema.exclude(['manual']).options;
export type GaitMode = (typeof GAIT_MODES)[number];

/** The run modes this injury has, in the fixed order of `GAIT_MODES` (#157). */
export const gaitModesOf = (gait: KneeSimulation['gait']): GaitMode[] =>
  GAIT_MODES.filter((m) => gait[m] !== undefined);

/**
 * The button of each run mode. Typed over every running mode of the content schema: a mode added
 * there without a label fails the typecheck.
 */
export const RUN_MODE_LABEL: Readonly<Record<GaitMode, string>> = {
  flat: 'Đường phẳng',
  down: 'Xuống dốc',
  fast: 'Chạy nhanh',
};
