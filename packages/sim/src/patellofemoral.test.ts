import { describe, expect, it } from 'vitest';
import { curveAt, PATELLA_FLEX_RATIO, patellaFlexDeg, relativeTo } from './index';

const squat = [
  { deg: 0, value: 1 },
  { deg: 45, value: 4 },
  { deg: 90, value: 10 },
];
const extension = [
  { deg: 0, value: 6 },
  { deg: 90, value: 2 },
];

describe('patellofemoral helpers', () => {
  it('turns the patella by a fixed share of knee flexion', () => {
    expect(patellaFlexDeg(0)).toBe(0);
    expect(patellaFlexDeg(60)).toBeCloseTo(60 * PATELLA_FLEX_RATIO);
  });

  it('interpolates a curve and holds its ends', () => {
    expect(curveAt(squat, 22.5)).toBeCloseTo(2.5);
    expect(curveAt(squat, -10)).toBe(1);
    expect(curveAt(squat, 120)).toBe(10);
    expect(curveAt([], 30)).toBe(0);
  });

  it('scales every curve by the largest value of all of them', () => {
    expect(relativeTo(squat, [squat, extension], 90)).toBe(1);
    expect(relativeTo(extension, [squat, extension], 0)).toBeCloseTo(0.6);
  });
});
