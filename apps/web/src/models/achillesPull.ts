import type { ContactSimulation } from '@atlas/content-schema';
import { contactPull } from '@atlas/sim';
import { ACHILLES_CAMERAS, ACHILLES_GROUND_Y, buildAchillesRig } from '../scene/achillesRig';
import type { ContactModel } from './types';

/** Achilles tendinopathy: how hard the tendon is pulled through one foot contact (#248). */
export const achillesPull: ContactModel<ContactSimulation> = {
  driver: 'contact',
  glb: '/anatomy/achilles-right.glb',
  groundY: ACHILLES_GROUND_Y,
  buildRig: (scene, sim) => {
    const rig = buildAchillesRig(scene, (moment, way) => achillesPull.load(sim, moment, way));
    return { ...rig, frame: ({ moment, way }) => rig.update(moment, way) };
  },
  views: [{ name: 'lateral', label: 'Nhìn từ bên ngoài' }],
  cameras: ACHILLES_CAMERAS,
  layers: [],
  fibreView: false,
  labelsOn: true,
  load: ({ ways }, moment, way) => {
    const { peakAt, peakPull } = ways[way];
    const strongest = Math.max(...Object.values(ways).map((w) => w.peakPull));
    return contactPull(moment, { peakAt, peak: peakPull }) / strongest;
  },
  copy: {
    illustration:
      'Màu của gân, chuyển động của chân và thanh đo là minh họa, không phải số đo. Mô hình chỉ có cẳng chân và bàn chân.',
  },
};
