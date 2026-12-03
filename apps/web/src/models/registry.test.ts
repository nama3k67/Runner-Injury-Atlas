import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { MODELS, modelFor } from './registry';

describe('simulation model registry', () => {
  it('has a model for every simulation in content', () => {
    for (const { simulation } of content.injuries) expect(modelFor(simulation)).toBeDefined();
  });

  it('gives the ITBS model its zone, load and hip control from the content', () => {
    const sim = content.injuries[0]?.simulation;
    if (!sim) throw new Error('fixture missing');
    const model = modelFor(sim);
    expect(model).toBe(MODELS['itb-compression']);
    expect(model.zone(sim)).toEqual(sim.impingementZone);
    expect(model.hipMaxDeg(sim)).toBe(sim.compression.hipDropMaxDeg);
    const peak = model.load(sim, sim.compression.peakDeg, 0);
    expect(peak).toBeGreaterThan(model.load(sim, 0, 0));
  });

  it('fails loudly on a model name the app does not know', () => {
    const sim = content.injuries[0]?.simulation;
    if (!sim) throw new Error('fixture missing');
    expect(() => modelFor({ ...sim, model: 'pf-compression' } as never)).toThrow(
      /No simulation model "pf-compression"/,
    );
  });
});
