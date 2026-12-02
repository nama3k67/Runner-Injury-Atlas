import { describe, expect, it } from 'vitest';
import meta from '../../public/anatomy/leg-right.meta.json';

// Landmarks for patellofemoral pain (ADR 0017), computed by tools/anatomy-pipeline. These
// checks catch a pipeline change that puts them on the wrong side of the knee. In the
// three.js frame: y is up, anterior is -z, the origin is the knee flexion pivot.
const v = (p: readonly number[]) => ({ x: p[0] ?? NaN, y: p[1] ?? NaN, z: p[2] ?? NaN });

describe('patellofemoral landmarks', () => {
  const base = v(meta.patellaBase);
  const apex = v(meta.patellaApex);
  const tuberosity = v(meta.tibialTuberosity);
  const quadTop = v(meta.quadTendonTop);
  const groove = meta.trochlea.map(v);

  it('orders the extensor chain from top to bottom', () => {
    expect(quadTop.y).toBeGreaterThan(base.y);
    expect(base.y).toBeGreaterThan(apex.y);
    expect(apex.y).toBeGreaterThan(tuberosity.y);
  });

  it('keeps the tendons in front of the joint', () => {
    for (const p of [base, apex, tuberosity, quadTop]) expect(p.z).toBeLessThan(-2);
  });

  it('runs the trochlear groove up the front of the femur, behind the patella', () => {
    expect(groove.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < groove.length; i++)
      expect(groove[i]?.y ?? NaN).toBeGreaterThan(groove[i - 1]?.y ?? NaN);
    for (const g of groove) {
      expect(g.z).toBeLessThan(0);
      expect(g.z).toBeGreaterThan(base.z);
    }
  });
});
