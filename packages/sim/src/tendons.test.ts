import { describe, expect, it } from 'vitest';
import { tendonBands } from './index';

const p = (x: number, y: number, z: number) => ({ x, y, z });
const landmarks = {
  patellaBase: p(1, 0, -4),
  patellaApex: p(1, -3.5, -3.7),
  tibialTuberosity: p(1, -6.2, -3.8),
  quadTendonTop: p(1.4, 3.2, -5.3),
};

describe('tendonBands', () => {
  it('runs the patellar tendon from the patella apex to the tibial tuberosity', () => {
    const { patellar } = tendonBands(landmarks);
    expect(patellar.from).toEqual(landmarks.patellaApex);
    expect(patellar.to).toEqual(landmarks.tibialTuberosity);
  });

  it('runs the quadriceps tendon down to the patella base, a little thicker', () => {
    const { quadriceps, patellar } = tendonBands(landmarks, 0.4);
    expect(quadriceps.from).toEqual(landmarks.quadTendonTop);
    expect(quadriceps.to).toEqual(landmarks.patellaBase);
    expect(quadriceps.radius).toBeGreaterThan(patellar.radius);
  });
});
