import { runModeSchema } from '@atlas/content-schema';
import { describe, expect, it } from 'vitest';
import { GAIT_MODES, gaitModesOf } from './runModes';

describe('run modes (#97, #147)', () => {
  it('lists the running modes of the content schema, in its order, without manual', () => {
    expect(GAIT_MODES).toEqual(runModeSchema.options.filter((m) => m !== 'manual'));
  });

  it('lists only the modes an injury has, in the fixed order (#157)', () => {
    const curve = { stanceEnd: 0.4, keyframes: [], explanation: '' };
    expect(gaitModesOf({ fast: curve, flat: curve })).toEqual(['flat', 'fast']);
    expect(gaitModesOf({ down: curve })).toEqual(['down']);
  });
});
