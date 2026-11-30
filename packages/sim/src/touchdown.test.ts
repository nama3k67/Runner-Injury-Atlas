import { describe, expect, it } from 'vitest';
import { type GaitKeyframe, touchdownVerdict } from './index';

const ZONE = { minDeg: 20, maxDeg: 30 };
const stride = (deg: number): GaitKeyframe[] => [
  { phase: 0, deg },
  { phase: 0.5, deg: 90 },
  { phase: 1, deg },
];

describe('touchdownVerdict', () => {
  it('reads the knee angle at phase 0, rounded for display', () => {
    expect(touchdownVerdict(stride(21.4), ZONE)).toEqual({ deg: 21, where: 'in' });
  });
  it('places a straighter knee below the zone and a more bent one above it', () => {
    expect(touchdownVerdict(stride(9), ZONE).where).toBe('below');
    expect(touchdownVerdict(stride(33), ZONE).where).toBe('above');
  });
  it('counts the zone edges as inside, like inZone', () => {
    expect(touchdownVerdict(stride(20), ZONE).where).toBe('in');
    expect(touchdownVerdict(stride(30), ZONE).where).toBe('in');
  });
  it('judges the exact angle, not the rounded one', () => {
    expect(touchdownVerdict(stride(19.6), ZONE)).toEqual({ deg: 20, where: 'below' });
  });
});
