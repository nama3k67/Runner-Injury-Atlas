import type { Simulation } from '@atlas/content-schema';
import { compression } from '@atlas/sim';
import { buildItbsRig } from '../scene/itbsRig';
import type { SimModel } from './types';

/** ITBS: the iliotibial band compressing the fat pad near 20–30° of knee flexion. */
type Itb = Extract<Simulation, { model: 'itb-compression' }>;

export const itbCompression: SimModel<Itb> = {
  buildRig: (scene, sim) => buildItbsRig(scene, sim.compression),
  zone: (sim) => sim.impingementZone,
  load: (sim, knee, hip) => compression(knee, hip, sim.compression),
  loadText: (sim, knee, hip) => `${Math.round(compression(knee, hip, sim.compression) * 100)}%`,
  hipMaxDeg: (sim) => sim.compression.hipDropMaxDeg,
  insight: (sim) =>
    sim.insight && {
      bands: sim.insight.bands,
      hip: sim.insight.hipDrop,
    },
  layers: ['bone', 'muscle', 'itb', 'fat'],
  fibreView: true,
  runMeter: true,
  copy: {
    zone: 'vùng ép',
    zoneInside: 'TRONG VÙNG ÉP',
    zoneOutside: 'Ngoài vùng ép',
    meter: 'Mức ép lớp mỡ (minh họa)',
    runHint:
      'Hãy để ý **lúc tiếp đất** (đầu chu kỳ) gối đang ở đâu so với vùng ép. Lớp mỡ ở gối sẽ đỏ lên mỗi khi gối đi qua vùng ép.',
    illustration:
      'Lớp mỡ, sợi Kaplan và mũi tên là phần minh họa thêm, không có trong dữ liệu gốc. Mức ép (%) và màu "Sợi căng" là minh họa định tính, không phải số đo.',
  },
};
