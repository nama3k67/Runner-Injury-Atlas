import { runModeSchema } from '@atlas/content-schema';
import { describe, expect, it } from 'vitest';
import { GAIT_MODES, RUN_MODE_UI } from './runModes';

describe('run modes (#97, #147)', () => {
  it('lists the running modes of the content schema, in its order, without manual', () => {
    expect(GAIT_MODES).toEqual(runModeSchema.options.filter((m) => m !== 'manual'));
  });

  it('keeps the v0.3 labels, names and chart colours', () => {
    expect(RUN_MODE_UI).toEqual({
      flat: { label: 'Đường phẳng', name: 'đường phẳng, pace dễ', colour: '#7cc4f5' },
      down: { label: 'Xuống dốc', name: 'xuống dốc', colour: '#f5a524' },
      fast: { label: 'Chạy nhanh', name: 'chạy nhanh', colour: '#34d399' },
    });
  });
});
