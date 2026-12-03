import { compression } from '@atlas/sim';
import { buildItbsRig } from '../scene/itbsRig';
import type { SimModel } from './types';

/** ITBS: the iliotibial band compressing the fat pad near 20–30° of knee flexion. */
export const itbCompression: SimModel = {
  buildRig: (scene, sim) => buildItbsRig(scene, sim.compression),
  zone: (sim) => sim.impingementZone,
  load: (sim, knee, hip) => compression(knee, hip, sim.compression),
  hipMaxDeg: (sim) => sim.compression.hipDropMaxDeg,
  insight: (sim) =>
    sim.insight && {
      bands: sim.insight.bands,
      hip: sim.insight.hipDrop,
    },
  layers: ['bone', 'muscle', 'itb', 'fat'],
  fibreView: true,
  copy: {
    meter: 'Mức ép lớp mỡ (minh họa)',
    runHint: 'Lớp mỡ ở gối sẽ đỏ lên mỗi khi gối đi qua vùng ép.',
    illustration:
      'Lớp mỡ, sợi Kaplan và mũi tên là phần minh họa thêm, không có trong dữ liệu gốc. Mức ép (%) và màu "Sợi căng" là minh họa định tính, không phải số đo.',
  },
};
