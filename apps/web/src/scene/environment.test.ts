import { PointLight } from 'three';
import { describe, expect, it } from 'vitest';
import { roomEnvironment } from './environment';

describe('roomEnvironment', () => {
  it('lights the room as three r160 did for v0.3, not at r187 strength (#152)', () => {
    const lights: PointLight[] = [];
    roomEnvironment().traverse((o) => {
      if (o instanceof PointLight) lights.push(o);
    });
    expect(lights.map((l) => l.intensity)).toEqual([5]);
  });
});
