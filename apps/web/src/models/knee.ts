import { FOOT_Y } from '../scene/itbsRig';
import type { KneeModel, KneeRig, Rig } from './types';

/** What the models of the whole right leg share: the file, the ground and the camera buttons. */
export const WHOLE_LEG = {
  driver: 'knee',
  glb: '/anatomy/leg-right.glb',
  groundY: FOOT_Y - 0.3,
  // In the guide's order and words.
  views: [
    { name: 'lateral', label: 'Cả chân' },
    { name: 'knee', label: 'Gối' },
    { name: 'hip', label: 'Hông' },
    { name: 'front', label: 'Phía trước' },
  ],
} as const satisfies Partial<KneeModel>;

/** Poses a knee rig from the store. While a run mode plays, the load shows only with `runLoad`. */
export function followKnee(rig: KneeRig, runLoad: boolean): Rig {
  return {
    ...rig,
    frame: ({ knee, hip, tension, mode }) =>
      rig.update(knee, hip, tension, mode === 'manual' || runLoad),
  };
}
