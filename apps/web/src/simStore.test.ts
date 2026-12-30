import { advancePhase, gaitAngle } from '@atlas/sim';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { settledPose, useSimStore } from './simStore';

const flat = [
  { phase: 0, deg: 21 },
  { phase: 0.5, deg: 90 },
  { phase: 1, deg: 21 },
];
const GAIT = {
  flat: { stanceEnd: 0.36, keyframes: flat, explanation: '' },
  down: { stanceEnd: 0.38, keyframes: flat, explanation: '' },
  fast: { stanceEnd: 0.28, keyframes: flat, explanation: '' },
};

/** The device's reduced-motion setting, which Node lacks. */
const setReducedMotion = (matches: boolean) => vi.stubGlobal('matchMedia', () => ({ matches }));
beforeEach(() => setReducedMotion(false));
afterEach(() => vi.unstubAllGlobals());

const allOn = { bone: true, muscle: true, itb: true, fat: true };

describe('useSimStore', () => {
  it('sets knee and hip, and reset returns to the neutral pose', () => {
    const { setKnee, setHip, reset } = useSimStore.getState();
    setKnee(25);
    setHip(4.5);
    expect(useSimStore.getState()).toMatchObject({ knee: 25, hip: 4.5 });

    reset();
    expect(useSimStore.getState()).toMatchObject({ knee: 0, hip: 0 });
  });

  it('starts with every layer on, toggles one at a time, and reset turns them back on', () => {
    const { toggleLayer, reset } = useSimStore.getState();
    expect(useSimStore.getState().layers).toEqual(allOn);

    toggleLayer('muscle');
    expect(useSimStore.getState().layers).toEqual({ ...allOn, muscle: false });
    toggleLayer('muscle');
    expect(useSimStore.getState().layers).toEqual(allOn);

    toggleLayer('fat');
    reset();
    expect(useSimStore.getState().layers).toEqual(allOn);
  });

  it('selects one term at a time, clears it, and reset clears it', () => {
    const { select, reset } = useSimStore.getState();
    expect(useSimStore.getState().selected).toBeNull();

    select('femur');
    select('kaplan');
    expect(useSimStore.getState().selected).toBe('kaplan');
    select(null);
    expect(useSimStore.getState().selected).toBeNull();

    select('itb');
    reset();
    expect(useSimStore.getState().selected).toBeNull();
  });

  it('counts every view request, so asking for the current preset again still moves the camera', () => {
    const { setView, reset } = useSimStore.getState();
    expect(useSimStore.getState().view).toEqual({ name: 'lateral', seq: 0 });
    setView('knee');
    setView('knee');
    expect(useSimStore.getState().view).toEqual({ name: 'knee', seq: 2 });
    reset();
    expect(useSimStore.getState().view).toEqual({ name: 'lateral', seq: 0 });
  });

  it('opening a term applies its scene hint, and only the parts the hint has', () => {
    const { openTerm, setKnee, setHip, tick, reset } = useSimStore.getState();
    setKnee(10);
    setHip(2);

    openTerm('fatpad', { structure: 'fatpad', camera: 'knee', kneeAngle: 25 }, 0);
    tick(900);
    expect(useSimStore.getState()).toMatchObject({
      selected: 'fatpad',
      view: { name: 'knee', seq: 1 },
      knee: 25,
      hip: 2,
    });

    openTerm('gmed', { camera: 'hip', hipDrop: 7 }, 1000);
    tick(1900);
    expect(useSimStore.getState()).toMatchObject({
      view: { name: 'hip', seq: 2 },
      knee: 25,
      hip: 7,
    });

    openTerm('cadence', undefined, 2000);
    expect(useSimStore.getState()).toMatchObject({
      selected: 'cadence',
      view: { seq: 2 },
      knee: 25,
    });
    reset();
  });

  it('starts with labels off, toggles them, and reset turns them back off', () => {
    const { toggleLabels, reset } = useSimStore.getState();
    expect(useSimStore.getState().labels).toBe(false);
    toggleLabels();
    expect(useSimStore.getState().labels).toBe(true);
    reset();
    expect(useSimStore.getState().labels).toBe(false);
  });

  describe('run mode', () => {
    it('a run mode drives the knee along its curve from the start of the stride', () => {
      const { setKnee, setMode, advanceGait, reset } = useSimStore.getState();
      expect(useSimStore.getState().mode).toBe('manual');
      setKnee(21);
      setMode('flat');
      expect(useSimStore.getState()).toMatchObject({ mode: 'flat', phase: 0 });
      advanceGait(0.026, GAIT, 0);
      const { phase, knee } = useSimStore.getState();
      expect(phase).toBeCloseTo(0.01);
      expect(knee).toBeCloseTo(gaitAngle(flat, phase));
      reset();
      expect(useSimStore.getState()).toMatchObject({ mode: 'manual', phase: 0 });
    });

    it('manual mode stops the stride and leaves the knee where it was', () => {
      const { setKnee, setMode, advanceGait, reset } = useSimStore.getState();
      setKnee(21);
      setMode('flat');
      advanceGait(0.05, GAIT, 0);
      setMode('manual');
      const { knee, phase } = useSimStore.getState();
      advanceGait(0.05, GAIT, 50);
      expect(useSimStore.getState()).toMatchObject({ knee, phase });
      reset();
    });

    it('a mode this injury lacks leaves the knee where it is (#157)', () => {
      const { setMode, advanceGait, reset } = useSimStore.getState();
      setMode('fast');
      const { knee, phase } = useSimStore.getState();
      advanceGait(0.05, { flat: GAIT.flat }, 0);
      expect(useSimStore.getState()).toMatchObject({ knee, phase });
      reset();
    });

    it('opening a term with a knee angle returns to manual mode', () => {
      const { setMode, openTerm, tick, reset } = useSimStore.getState();
      setMode('down');
      openTerm('fatpad', { kneeAngle: 25 }, 0);
      tick(900);
      expect(useSimStore.getState()).toMatchObject({ mode: 'manual', knee: 25 });
      setMode('down');
      openTerm('gmed', { camera: 'hip' }, 1000);
      expect(useSimStore.getState().mode).toBe('down');
      reset();
    });

    it('a tour step sets its mode, and tweens the knee only in manual mode (v0.3)', () => {
      const { enterTourStep, reset } = useSimStore.getState();
      enterTourStep(8, { mode: 'flat', kneeAngle: 10, hipDrop: 2 }, 0);
      expect(useSimStore.getState().mode).toBe('flat');
      expect(Object.keys(useSimStore.getState().tweens)).toEqual(['hip']);
      enterTourStep(11, { mode: 'manual', kneeAngle: 0 }, 0);
      expect(useSimStore.getState().mode).toBe('manual');
      expect(Object.keys(useSimStore.getState().tweens)).toContain('knee');
      reset();
    });
  });

  describe('easing to a pose the reader chose (#236)', () => {
    afterEach(() => useSimStore.getState().reset());

    it('opening a term eases the knee and the hip there, over the time the narration uses', () => {
      const { openTerm, tick } = useSimStore.getState();
      openTerm('hipdrop', { kneeAngle: 30, hipDrop: 8 }, 100);
      expect(useSimStore.getState()).toMatchObject({ knee: 0, hip: 0 });
      tick(550);
      expect(useSimStore.getState()).toMatchObject({ knee: 15, hip: 4 });
      tick(1000);
      expect(useSimStore.getState()).toMatchObject({ knee: 30, hip: 8, tweens: {} });
    });

    it('a run mode eases to the start of the stride, then plays it from there', () => {
      const { setKnee, setMode, advanceGait, tick } = useSimStore.getState();
      const start = 21.4; // a curve need not start on a slider step
      const gait = {
        flat: { ...GAIT.flat, keyframes: [{ phase: 0, deg: start }, ...flat.slice(1)] },
      };
      const frame = (now: number) => {
        useSimStore.getState().advanceGait(0.026, gait, now);
        tick(now);
      };
      setKnee(61);
      setMode('flat');
      frame(0);
      expect(useSimStore.getState()).toMatchObject({ knee: 61, phase: 0 });
      frame(450);
      expect(useSimStore.getState()).toMatchObject({ knee: 41, phase: 0 });
      frame(900);
      expect(useSimStore.getState()).toMatchObject({ knee: start, phase: 0, tweens: {} });
      frame(926);
      expect(useSimStore.getState().phase).toBeCloseTo(0.01);

      // A new mode starts its own stride the same way.
      setMode('down');
      advanceGait(0.026, GAIT, 1000);
      expect(useSimStore.getState()).toMatchObject({ phase: 0, tweens: { knee: { to: 21 } } });
    });

    it('a stride that wraps to exactly 0 plays on without a new ease', () => {
      const phase = 1 - advancePhase(0, 0.05);
      expect(advancePhase(phase, 0.05)).toBe(0);
      useSimStore.setState({ mode: 'flat', phase, knee: gaitAngle(flat, phase) });
      const { advanceGait } = useSimStore.getState();
      advanceGait(0.05, GAIT, 0);
      expect(useSimStore.getState().knee).toBe(21);
      useSimStore.setState({ knee: 22 }); // any angle but the start
      advanceGait(0.05, GAIT, 50);
      expect(useSimStore.getState().tweens).toEqual({});
    });

    it('the slider takes over from a running ease', () => {
      const { openTerm, tick, userPause, setKnee } = useSimStore.getState();
      openTerm('hipdrop', { kneeAngle: 30, hipDrop: 8 }, 0);
      tick(450);
      userPause('knee');
      setKnee(70);
      tick(500);
      expect(useSimStore.getState().knee).toBe(70);
      tick(900);
      expect(useSimStore.getState()).toMatchObject({ knee: 70, hip: 8 });
    });

    it('the slider takes over from the ease into a run mode', () => {
      const { setMode, advanceGait, tick, userPause, setKnee } = useSimStore.getState();
      setMode('flat');
      advanceGait(0.026, GAIT, 0);
      tick(450);
      userPause('knee');
      setMode('manual');
      setKnee(70);
      advanceGait(0.026, GAIT, 500);
      tick(500);
      expect(useSimStore.getState()).toMatchObject({ mode: 'manual', knee: 70, tweens: {} });
    });

    it('under reduced motion the pose is set at once, over a running ease too', () => {
      const { openTerm, setMode, advanceGait, addTween } = useSimStore.getState();
      setReducedMotion(true);
      addTween('kneeAngle', 60, 1000, 0);
      openTerm('hipdrop', { kneeAngle: 30, hipDrop: 8 }, 0);
      expect(useSimStore.getState()).toMatchObject({ knee: 30, hip: 8, tweens: {} });
      setMode('flat');
      advanceGait(0.026, GAIT, 0);
      expect(useSimStore.getState()).toMatchObject({ knee: 21, phase: 0, tweens: {} });
      advanceGait(0.026, GAIT, 26);
      expect(useSimStore.getState().phase).toBeGreaterThan(0);
    });

    it('the settled pose is where an ease ends, and the live pose in the narration', () => {
      const { openTerm, tick, userPause, enterTourStep, addTween } = useSimStore.getState();
      openTerm('hipdrop', { kneeAngle: 30, hipDrop: 8 }, 0);
      tick(450);
      expect(settledPose(useSimStore.getState())).toEqual({ knee: 30, hip: 8 });
      userPause('knee');
      expect(settledPose(useSimStore.getState())).toEqual({ knee: 15, hip: 8 });
      enterTourStep(0, {}, 1000);
      addTween('kneeAngle', 65, 4000, 1000);
      expect(settledPose(useSimStore.getState()).knee).toBe(15);
    });
  });

  describe('tour', () => {
    it('entering a step applies its camera, highlight and tension, and tweens only the pose it sets', () => {
      const { setKnee, setHip, select, enterTourStep, tick, reset } = useSimStore.getState();
      setKnee(30);
      setHip(3);
      select('femur');

      enterTourStep(2, { camera: 'knee', kneeAngle: 0, highlight: 'kaplan', showTension: true }, 0);
      expect(useSimStore.getState()).toMatchObject({
        tour: { step: 2, line: 0, status: 'playing' },
        view: { name: 'knee', seq: 1 },
        highlight: 'kaplan',
        selected: null,
        tension: true,
        knee: 30,
        hip: 3,
      });
      tick(450);
      expect(useSimStore.getState().knee).toBe(15);
      tick(900);
      expect(useSimStore.getState()).toMatchObject({ knee: 0, hip: 3, tweens: {} });

      // A step without a highlight key keeps the current one; null clears it.
      enterTourStep(3, {}, 1000);
      expect(useSimStore.getState()).toMatchObject({ highlight: 'kaplan', view: { seq: 1 } });
      enterTourStep(4, { highlight: null }, 1000);
      expect(useSimStore.getState().highlight).toBeNull();
      reset();
    });

    it('rounds tweened values to the slider steps', () => {
      const { addTween, tick, reset } = useSimStore.getState();
      addTween('kneeAngle', 25, 1000, 0);
      addTween('hipDrop', 8, 1000, 0);
      tick(333);
      const { knee, hip } = useSimStore.getState();
      expect(Number.isInteger(knee)).toBe(true);
      expect(Number.isInteger(hip * 2)).toBe(true);
      reset();
    });

    it('a reader control pauses a playing tour and cancels the tween it fights', () => {
      const { enterTourStep, addTween, userPause, reset } = useSimStore.getState();
      enterTourStep(0, {}, 0);
      addTween('kneeAngle', 60, 1000, 0);
      addTween('hipDrop', 6, 1000, 0);

      userPause('knee');
      expect(useSimStore.getState().tour?.status).toBe('userPaused');
      expect(Object.keys(useSimStore.getState().tweens)).toEqual(['hip']);

      // Paused or not touring: nothing to pause.
      useSimStore.getState().setTourStatus('paused');
      userPause();
      expect(useSimStore.getState().tour?.status).toBe('paused');
      reset();
      userPause();
      expect(useSimStore.getState().tour).toBeNull();
    });

    it('stopping clears the tour, its highlight and its tweens, and keeps the pose', () => {
      const { enterTourStep, addTween, setKnee, stopTour, reset } = useSimStore.getState();
      enterTourStep(1, { highlight: 'itb' }, 0);
      addTween('hipDrop', 6, 1000, 0);
      setKnee(40);
      stopTour();
      expect(useSimStore.getState()).toMatchObject({
        tour: null,
        highlight: null,
        tweens: {},
        knee: 40,
      });
      reset();
    });
  });

  it('starts with the fibre tension view off, toggles it, and reset turns it off', () => {
    const { toggleTension, reset } = useSimStore.getState();
    expect(useSimStore.getState().tension).toBe(false);
    toggleTension();
    expect(useSimStore.getState().tension).toBe(true);
    reset();
    expect(useSimStore.getState().tension).toBe(false);
  });
});

describe('a foot contact (ADR 0021)', () => {
  afterEach(() => useSimStore.getState().reset());

  it('starts at landing, running slowly, and still', () => {
    expect(useSimStore.getState()).toMatchObject({ way: 'slow', moment: 0, playing: false });
  });

  it('moves on only while it plays, and starts over after leaving the ground', () => {
    const { setMoment, setPlaying, playContact } = useSimStore.getState();
    setMoment(0.5);
    playContact(0.02);
    expect(useSimStore.getState().moment).toBe(0.5);
    setPlaying(true);
    playContact(0.02);
    expect(useSimStore.getState().moment).toBeGreaterThan(0.5);
    setMoment(0.999);
    playContact(0.05);
    expect(useSimStore.getState().moment).toBeLessThan(0.1);
  });

  it('a narration step sets the way and eases to its moment; play and an ease never fight', () => {
    const { enterTourStep, addTween, setPlaying, userPause, tick } = useSimStore.getState();
    setPlaying(true);
    enterTourStep(0, { way: 'walk', moment: 0.7 }, 0);
    expect(useSimStore.getState()).toMatchObject({ way: 'walk', playing: false, moment: 0 });
    tick(900);
    expect(useSimStore.getState()).toMatchObject({ moment: 0.7, tweens: {} });

    addTween('moment', 1, 1000, 1000);
    setPlaying(true);
    expect(useSimStore.getState()).toMatchObject({ playing: true, tweens: {} });

    addTween('moment', 1, 1000, 1000);
    userPause('moment');
    expect(useSimStore.getState()).toMatchObject({ tour: { status: 'userPaused' }, tweens: {} });
  });

  it('keeps the moment when the way of moving changes', () => {
    const { setMoment, setWay } = useSimStore.getState();
    setMoment(0.6);
    setWay('fast');
    expect(useSimStore.getState()).toMatchObject({ way: 'fast', moment: 0.6 });
  });
});
