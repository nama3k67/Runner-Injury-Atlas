import { runModeSchema } from '@atlas/content-schema';
import type { RunMode } from './simStore';

interface ModeUi {
  /** On the mode buttons and the chart legend. */
  label: string;
}
interface GaitModeUi extends ModeUi {
  /** In the insight text while the mode plays. */
  name: string;
  /** The mode's curve in the gait chart. */
  colour: string;
}

/**
 * How each run mode is named and drawn, from legacy v0.3 (#97). Typed over every mode of the
 * content schema: a mode added there without a label, name and colour fails the typecheck.
 */
export const RUN_MODE_UI: { readonly [M in RunMode]: M extends 'manual' ? ModeUi : GaitModeUi } = {
  manual: { label: 'Tay' },
  flat: { label: 'Đường phẳng', name: 'đường phẳng, pace dễ', colour: '#7cc4f5' },
  down: { label: 'Xuống dốc', name: 'xuống dốc', colour: '#f5a524' },
  fast: { label: 'Chạy nhanh', name: 'chạy nhanh', colour: '#34d399' },
};

/** Every run mode, in the content schema's order: the order of the mode buttons. */
export const RUN_MODES: readonly RunMode[] = runModeSchema.options;
