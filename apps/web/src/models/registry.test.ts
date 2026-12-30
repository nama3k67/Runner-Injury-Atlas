import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { content, findInjury } from '../content';
import { useSimStore } from '../simStore';
import { followKnee } from './knee';
import { MODELS, modelFor } from './registry';
import type { KneeRig } from './types';

describe('simulation model registry', () => {
  it('has a model for every simulation in content', () => {
    for (const { simulation } of content.injuries)
      if (simulation) expect(modelFor(simulation)).toBeDefined();
  });

  it('gives the ITBS model its zone, load and hip control from the content', () => {
    const sim = findInjury('itbs')?.simulation;
    if (sim?.model !== 'itb-compression') throw new Error('fixture missing');
    const model = modelFor(sim);
    expect(model).toBe(MODELS['itb-compression']);
    expect(model.zone(sim)).toEqual(sim.impingementZone);
    expect(model.hipMaxDeg(sim)).toBe(sim.compression.hipDropMaxDeg);
    const peak = model.load(sim, sim.compression.peakDeg, 0);
    expect(peak).toBeGreaterThan(model.load(sim, 0, 0));
  });

  it('fails loudly on a model name the app does not know', () => {
    const sim = findInjury('itbs')?.simulation;
    if (!sim) throw new Error('fixture missing');
    expect(() => modelFor({ ...sim, model: 'no-such-model' } as never)).toThrow(
      /No simulation model "no-such-model"/,
    );
  });
});

describe('pf-compression model', () => {
  const itbs = findInjury('itbs')?.simulation;
  if (itbs?.model !== 'itb-compression') throw new Error('fixture missing');
  const pf = {
    model: 'pf-compression' as const,
    note: 'Minh họa định tính.',
    sources: ['r28'],
    comparison: [
      { minDeg: 0, maxDeg: 37, squatVsExtension: 'lower' as const, source: 'r28' },
      { minDeg: 38, maxDeg: 52, squatVsExtension: 'similar' as const, source: 'r28' },
      { minDeg: 53, maxDeg: 90, squatVsExtension: 'higher' as const, source: 'r28' },
    ],
    gait: itbs.gait,
  };

  it('keeps its squat-vs-extension signals out of a running stride (#157, #160)', () => {
    expect(MODELS['pf-compression'].runLoad).toBe(false);
    expect(MODELS['itb-compression'].runLoad).toBe(true);
  });

  it('is registered and has no hip control', () => {
    const model = modelFor(pf);
    expect(model).toBe(MODELS['pf-compression']);
    expect(model.hipMaxDeg(pf)).toBeNull();
    expect(model.layers).toEqual(['bone', 'muscle']);
  });

  it('reads the comparison band for the angle, in words, never as a percentage', () => {
    const model = modelFor(pf);
    expect(model.loadText(pf, 10, 0)).toBe('Ít hơn');
    expect(model.loadText(pf, 45, 0)).toBe('Tương đương');
    expect(model.loadText(pf, 80, 0)).toBe('Nhiều hơn');
    expect(model.load(pf, 80, 0)).toBeGreaterThan(model.load(pf, 10, 0));
    for (const deg of [0, 30, 45, 60, 90]) expect(model.loadText(pf, deg, 0)).not.toMatch(/%/);
  });

  it('highlights the angles where the squat loads the joint more', () => {
    expect(modelFor(pf).zone(pf)).toEqual({ minDeg: 53, maxDeg: 90 });
  });
});

describe('model wording', () => {
  it('names each model its own highlighted band and readout', () => {
    expect(MODELS['itb-compression'].copy).toMatchObject({
      zone: 'vùng ép',
      zoneInside: 'Trong vùng ép',
      zoneOutside: 'Ngoài vùng ép',
    });
    expect(MODELS['pf-compression'].copy.zone).toBe('vùng gập sâu');
    expect(MODELS['pf-compression'].copy.zoneInside).not.toMatch(/vùng ép/i);
  });
});

describe('what a model brings to the page (ADR 0021)', () => {
  it.each(Object.entries(MODELS))('%s names an anatomy file that exists', (_, model) => {
    expect(existsSync(new URL(`../../public${model.glb}`, import.meta.url))).toBe(true);
  });

  it('keeps the four camera buttons of the leg, in order', () => {
    for (const model of Object.values(MODELS).filter((m) => m.driver === 'knee'))
      expect(model.views.map((v) => v.label)).toEqual(['Cả chân', 'Gối', 'Hông', 'Phía trước']);
  });

  it('poses a knee rig from the store, and shows the load in a run mode only with runLoad', () => {
    const update = vi.fn();
    const rig = { update } as unknown as KneeRig;
    const state = { ...useSimStore.getState(), knee: 25, hip: 4, tension: true };
    followKnee(rig, false).frame({ ...state, mode: 'manual' });
    expect(update).toHaveBeenLastCalledWith(25, 4, true, true);
    followKnee(rig, false).frame({ ...state, mode: 'flat' });
    expect(update).toHaveBeenLastCalledWith(25, 4, true, false);
    followKnee(rig, true).frame({ ...state, mode: 'flat' });
    expect(update).toHaveBeenLastCalledWith(25, 4, true, true);
  });
});

describe('achilles-pull model (#253)', () => {
  const sim = findInjury('achilles')?.simulation;
  if (sim?.model !== 'achilles-pull') throw new Error('fixture missing');
  const model = modelFor(sim);
  const peak = (way: 'walk' | 'slow' | 'fast') => model.load(sim, sim.ways[way].peakAt, way);

  it('keeps the three peaks of its content in their ratio, the strongest at 1', () => {
    expect(peak('fast')).toBe(1);
    expect(peak('slow') / peak('walk')).toBeCloseTo(80.4 / 44.0, 6);
    expect(peak('fast') / peak('walk')).toBeCloseTo(98.7 / 44.0, 6);
  });

  it('says in words what the ratio is: almost double, and more than double', () => {
    expect(sim.ways.slow.text).toContain('gần gấp đôi');
    expect(peak('slow') / peak('walk')).toBeLessThan(2);
    expect(sim.ways.fast.text).toContain('hơn gấp đôi');
    expect(peak('fast') / peak('walk')).toBeGreaterThan(2);
  });

  it('starts with the labels on, because no click names its parts', () => {
    expect(model.labelsOn).toBe(true);
    for (const { driver, labelsOn } of Object.values(MODELS))
      if (driver === 'knee') expect(labelsOn).toBeUndefined();
  });
});
