import type { Simulation } from '@atlas/content-schema';
import { buildPfRig, PF_CAMERAS } from '../scene/pfRig';
import type { SimModel } from './types';

type Pf = Extract<Simulation, { model: 'pf-compression' }>;
type Comparison = Pf['comparison'][number]['squatVsExtension'];

/**
 * Where the bar sits for each comparison. Ordinal, not a measurement: the source gives which
 * exercise loads the patellofemoral joint more at an angle, not by how much (#121).
 */
const LEVEL: Readonly<Record<Comparison, number>> = { lower: 0.2, similar: 0.5, higher: 0.85 };
const WORDS: Readonly<Record<Comparison, string>> = {
  lower: 'Ít hơn',
  similar: 'Tương đương',
  higher: 'Nhiều hơn',
};

/** The comparison band for this angle; bands tile 0–90° (validate.ts). */
export function comparisonAt(sim: Pf, kneeDeg: number): Comparison {
  const deg = Math.round(kneeDeg);
  const band =
    sim.comparison.find((b) => deg >= b.minDeg && deg <= b.maxDeg) ??
    sim.comparison[sim.comparison.length - 1];
  return band?.squatVsExtension ?? 'similar';
}

/** Patellofemoral pain: the squat against knee extension, angle by angle. */
export const pfCompression: SimModel<Pf> = {
  buildRig: (scene, sim) => buildPfRig(scene, (knee) => LEVEL[comparisonAt(sim, knee)]),
  zone: (sim) => {
    const higher = sim.comparison.filter((b) => b.squatVsExtension === 'higher');
    const first = higher[0];
    const last = higher[higher.length - 1];
    return first && last ? { minDeg: first.minDeg, maxDeg: last.maxDeg } : { minDeg: 0, maxDeg: 0 };
  },
  load: (sim, knee) => LEVEL[comparisonAt(sim, knee)],
  loadText: (sim, knee) => WORDS[comparisonAt(sim, knee)],
  hipMaxDeg: () => null,
  insight: (sim) => sim.insight && { bands: sim.insight.bands },
  layers: ['bone', 'muscle'],
  fibreView: false,
  // The comparison is between two exercises, not a stride (#157, #160).
  runLoad: false,
  cameras: PF_CAMERAS,
  copy: {
    zone: 'vùng gập sâu',
    zoneInside: 'GẬP SÂU: NGỒI XỔM ÉP HƠN',
    zoneOutside: 'Ngoài vùng gập sâu',
    meter: 'Ngồi xổm ép khớp bánh chè–đùi so với đá đùi bằng máy, cùng góc gối (định tính)',
    runHint:
      'Hãy để ý **lúc gối gập nhiều nhất** trong pha chịu lực, rồi đọc giải thích dưới biểu đồ. Thanh so sánh ngồi xổm với đá đùi và màu đỏ sau bánh chè được tắt khi chạy, vì chúng so hai bài tập, không phải bước chạy.',
    illustration:
      'Gân bánh chè, gân cơ tứ đầu, chuyển động của bánh chè và vùng đỏ sau bánh chè là phần minh họa thêm. Thanh đo chỉ so sánh định tính giữa hai bài tập, không phải số đo.',
  },
};
