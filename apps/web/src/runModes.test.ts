import { runModeSchema } from '@atlas/content-schema';
import { describe, expect, it } from 'vitest';
import { GAIT_MODES, gaitModesOf, RUN_MODE_UI } from './runModes';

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

  it('lists only the modes an injury has, in the fixed order (#157)', () => {
    const curve = { stanceEnd: 0.4, keyframes: [], explanation: '' };
    expect(gaitModesOf({ fast: curve, flat: curve })).toEqual(['flat', 'fast']);
    expect(gaitModesOf({ down: curve })).toEqual(['down']);
  });
});
