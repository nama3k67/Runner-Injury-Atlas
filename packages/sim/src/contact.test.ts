import { describe, expect, it } from 'vitest';
import {
  advanceContact,
  CONTACT_POSES,
  CONTACT_WAYS,
  type ContactWay,
  contactPose,
  contactPull,
  contactStage,
  lowerLegWeights,
  type PullParams,
} from './index';

// The figures the Achilles page will carry in its content (#253), from r55 and r56.
const PULL: Readonly<Record<ContactWay, PullParams>> = {
  walk: { peakAt: 0.7, peak: 44.0 },
  slow: { peakAt: 0.6, peak: 80.4 },
  fast: { peakAt: 0.6, peak: 98.7 },
};
const moments = Array.from({ length: 1001 }, (_, i) => i / 1000);

describe('contactPull', () => {
  it.each(CONTACT_WAYS)('%s: is zero at landing and on leaving the ground', (way) => {
    expect(contactPull(0, PULL[way])).toBe(0);
    expect(contactPull(1, PULL[way])).toBe(0);
  });

  it.each(CONTACT_WAYS)('%s: rises to one peak at its moment, then only falls', (way) => {
    const { peakAt, peak } = PULL[way];
    expect(contactPull(peakAt, PULL[way])).toBeCloseTo(peak, 9);
    for (const [i, m] of moments.entries()) {
      const next = moments[i + 1];
      if (next === undefined) continue;
      const step = contactPull(next, PULL[way]) - contactPull(m, PULL[way]);
      if (next <= peakAt) expect(step, `at ${m}`).toBeGreaterThan(0);
      else if (m >= peakAt) expect(step, `at ${m}`).toBeLessThan(0);
    }
  });

  it('keeps the three peaks in the ratio 44.0 : 80.4 : 98.7', () => {
    const top = (way: ContactWay) => Math.max(...moments.map((m) => contactPull(m, PULL[way])));
    expect(top('slow') / top('walk')).toBeCloseTo(80.4 / 44.0, 6);
    expect(top('fast') / top('walk')).toBeCloseTo(98.7 / 44.0, 6);
  });

  it('stays at zero outside the contact', () => {
    expect(contactPull(-0.2, PULL.slow)).toBe(0);
    expect(contactPull(1.2, PULL.slow)).toBe(0);
  });
});

describe('contactPose', () => {
  it.each(CONTACT_WAYS)('%s: passes through every keyframe, both ends included', (way) => {
    const poses = CONTACT_POSES[way];
    expect(poses[0]?.at).toBe(0);
    expect(poses[poses.length - 1]?.at).toBe(1);
    for (const p of poses) {
      const { footDeg, shankDeg } = contactPose(poses, p.at);
      expect(footDeg).toBeCloseTo(p.footDeg, 9);
      expect(shankDeg).toBeCloseTo(p.shankDeg, 9);
    }
  });

  it.each(CONTACT_WAYS)('%s: never leaves the range of the two keyframes around it', (way) => {
    // An overshoot would push the foot through the ground.
    const poses = CONTACT_POSES[way];
    for (const m of moments) {
      const i = poses.findIndex((p) => m <= p.at);
      const b = poses[i];
      const a = poses[Math.max(0, i - 1)];
      if (!a || !b) throw new Error(`no keyframes around ${m}`);
      const pose = contactPose(poses, m);
      for (const key of ['footDeg', 'shankDeg'] as const) {
        expect(pose[key]).toBeGreaterThanOrEqual(Math.min(a[key], b[key]) - 1e-9);
        expect(pose[key]).toBeLessThanOrEqual(Math.max(a[key], b[key]) + 1e-9);
      }
    }
  });

  it('moves smoothly: no jump and no sudden change of speed', () => {
    for (const way of CONTACT_WAYS) {
      const foot = moments.map((m) => contactPose(CONTACT_POSES[way], m).footDeg);
      const speed = foot.slice(1).map((v, i) => v - (foot[i] ?? NaN));
      for (const [i, s] of speed.slice(1).entries())
        expect(Math.abs(s - (speed[i] ?? NaN)), `${way} at ${i}`).toBeLessThan(0.01);
    }
  });

  it('holds the first and the last pose outside the contact', () => {
    expect(contactPose(CONTACT_POSES.slow, -1)).toEqual({ footDeg: -8, shankDeg: 0 });
    expect(contactPose(CONTACT_POSES.slow, 2)).toEqual({ footDeg: 46, shankDeg: 36 });
  });
});

describe('lowerLegWeights', () => {
  const bottom = -3.87;

  it('gives the lowest 5 cm to the heel and everything above 12 cm to the shank', () => {
    expect(lowerLegWeights(bottom, bottom)).toEqual({ foot: 1, shank: 0 });
    expect(lowerLegWeights(bottom + 5, bottom)).toEqual({ foot: 1, shank: 0 });
    expect(lowerLegWeights(bottom + 12, bottom)).toEqual({ foot: 0, shank: 1 });
    expect(lowerLegWeights(bottom + 40, bottom)).toEqual({ foot: 0, shank: 1 });
  });

  it('blends between them without a step, and always sums to 1', () => {
    let last = 0;
    for (let y = bottom; y < bottom + 15; y += 0.1) {
      const w = lowerLegWeights(y, bottom);
      expect(w.foot + w.shank).toBeCloseTo(1, 9);
      expect(w.shank - last).toBeGreaterThanOrEqual(0);
      expect(w.shank - last).toBeLessThan(0.03);
      last = w.shank;
    }
  });
});

describe('contactStage', () => {
  it('names landing, loading, the peak and the push-off, in that order', () => {
    const stages = moments.map((m) => contactStage(m, 0.6));
    expect([...new Set(stages)]).toEqual(['land', 'load', 'peak', 'push']);
    expect(contactStage(0.6, 0.6)).toBe('peak');
    expect(contactStage(0.6, 0.7)).toBe('load');
    expect(contactStage(1, 0.7)).toBe('push');
  });
});

describe('advanceContact', () => {
  it('moves on with time, starts over at the end, and does not jump after a stall', () => {
    expect(advanceContact(0.5, 0.024)).toBeCloseTo(0.51, 9);
    expect(advanceContact(0.999, 0.024)).toBeCloseTo(0.009, 9);
    expect(advanceContact(0.5, 10)).toBeLessThan(0.53);
  });
});
