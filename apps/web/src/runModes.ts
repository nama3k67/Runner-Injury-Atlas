import { runModeSchema, type Simulation } from '@atlas/content-schema';

/** The running modes; `manual` is the knee slider, not a mode with a button (#147). */
export const GAIT_MODES = runModeSchema.exclude(['manual']).options;
export type GaitMode = (typeof GAIT_MODES)[number];

/** The run modes this injury has, in the fixed order of `GAIT_MODES` (#157). */
export const gaitModesOf = (gait: Simulation['gait']): GaitMode[] =>
  GAIT_MODES.filter((m) => gait[m] !== undefined);

interface GaitModeUi {
  /** On the mode buttons and the chart legend. */
  label: string;
  /** In the insight text while the mode plays. */
  name: string;
  /** The mode's curve in the gait chart. */
  colour: string;
}

/**
 * How each run mode is named and drawn, from legacy v0.3 (#97). Typed over every running mode
 * of the content schema: a mode added there without a label, name and colour fails the typecheck.
 */
export const RUN_MODE_UI: { readonly [M in GaitMode]: GaitModeUi } = {
  flat: { label: 'Đường phẳng', name: 'đường phẳng, pace dễ', colour: 'var(--accent)' },
  down: { label: 'Xuống dốc', name: 'xuống dốc', colour: 'var(--warn)' },
  fast: { label: 'Chạy nhanh', name: 'chạy nhanh', colour: 'var(--ok)' },
};
