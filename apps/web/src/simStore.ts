import type { KneeSimulation, Term, Tour } from '@atlas/content-schema';
import { advanceContact, advancePhase, type ContactWay, gaitAngle } from '@atlas/sim';
import { create } from 'zustand';
import { reducedMotion } from './motion';
import { type TourStatus, type Tween, tweenAt } from './tour';

// The scene reads this with getState() in useFrame, so pose changes never re-render the canvas.

/** Toggleable groups of the anatomy scene. Lives here, not in the rig, so the page bundle skips three.js. */
export const LAYERS = ['bone', 'muscle', 'itb', 'fat'] as const;
export type Layer = (typeof LAYERS)[number];
export type LayerVisibility = Readonly<Record<Layer, boolean>>;

export type SceneHint = NonNullable<Term['injuries'][string]['scene']>;
export type CameraView = NonNullable<SceneHint['camera']>;

export type TourEnter = Tour['steps'][number]['enter'];
export type RunMode = NonNullable<TourEnter['mode']>;
type Gait = KneeSimulation['gait'];
type PoseKey = 'knee' | 'hip' | 'moment';
type TweenParam = 'kneeAngle' | 'hipDrop' | 'moment';
const POSE_KEY: Readonly<Record<TweenParam, PoseKey>> = {
  kneeAngle: 'knee',
  hipDrop: 'hip',
  moment: 'moment',
};
// Slider steps: knee 1°, hip 0.5°. The moment has none: its slider rounds what it shows.
const snap: Readonly<Record<PoseKey, (v: number) => number>> = {
  knee: Math.round,
  hip: (v) => Math.round(v * 2) / 2,
  moment: (v) => v,
};
/** v0.3 eases into a step's pose over 0.9 s. A pose the reader chooses takes as long. */
const ENTER_MS = 900;

export interface TourState {
  step: number;
  line: number;
  status: TourStatus;
}

export interface SimState {
  /** Knee flexion (deg). A run mode sets it every frame, so it is not always a whole number. */
  knee: number;
  hip: number;
  layers: LayerVisibility;
  /** Text labels on the model. */
  labels: boolean;
  /** The "Sợi căng" view: ITB fibres coloured by tension. */
  tension: boolean;
  /** Id of the dictionary term open in the panel. */
  selected: string | null;
  /** Term the tour points at. The open term wins over it. */
  highlight: string | null;
  /** Requested camera preset. `seq` counts requests, so asking for the same preset again moves the camera back. */
  view: { name: CameraView; seq: number };
  /** `manual`: the slider sets the knee. Otherwise the knee follows that mode's gait curve. */
  mode: RunMode;
  /** Position in the stride, 0..1. Exactly 0: the stride has not started, the knee may be easing to it. */
  phase: number;
  /** The way of moving whose foot contact is shown (models driven by a contact, ADR 0021). */
  way: ContactWay;
  /** Where in the contact: 0 is landing, 1 is leaving the ground. */
  moment: number;
  /** The contact plays over and over. */
  playing: boolean;
  tour: TourState | null;
  tweens: Partial<Record<PoseKey, Tween>>;
  setKnee: (deg: number) => void;
  setHip: (deg: number) => void;
  setWay: (way: ContactWay) => void;
  setMoment: (moment: number) => void;
  setPlaying: (playing: boolean) => void;
  /** Move a playing contact on by `dtSec`. */
  playContact: (dtSec: number) => void;
  toggleLayer: (layer: Layer) => void;
  toggleLabels: () => void;
  toggleTension: () => void;
  select: (term: string | null) => void;
  setView: (name: CameraView) => void;
  /** Open a term and apply its scene hint: move the camera, ease the knee and the hip. */
  openTerm: (term: string, hint: SceneHint | undefined, now: number) => void;
  /** Choosing a run mode starts its stride from foot strike; `manual` stops it. */
  setMode: (mode: RunMode) => void;
  /**
   * Ease the knee to the start of the stride, then move the stride on by `dtSec` and keep the knee
   * on the curve. No-op in manual mode or a mode this injury lacks.
   */
  advanceGait: (dtSec: number, gait: Gait, now: number) => void;
  /** Start playing a step from its first line and apply its `enter` state. */
  enterTourStep: (step: number, enter: TourEnter, now: number) => void;
  setTourLine: (line: number) => void;
  setTourStatus: (status: TourState['status']) => void;
  setHighlight: (term: string | null) => void;
  addTween: (param: TweenParam, to: number, ms: number, now: number) => void;
  /** Move to a pose the reader chose: a short tween, or at once under reduced motion. */
  easeTo: (param: TweenParam, to: number, now: number) => void;
  /** Advance the running tweens to `now`. */
  tick: (now: number) => void;
  /** The reader moved a control: pause a playing tour (v0.3 `tourUserPause`) and drop the tween it fights. */
  userPause: (fights?: PoseKey) => void;
  stopTour: () => void;
  reset: () => void;
}

const neutral = {
  knee: 0,
  hip: 0,
  layers: { bone: true, muscle: true, itb: true, fat: true },
  // Off everywhere: labels hide the parts they name. The tour still shows the one it reads.
  labels: false,
  tension: false,
  selected: null,
  highlight: null,
  view: { name: 'lateral' as CameraView, seq: 0 },
  mode: 'manual' as RunMode,
  phase: 0,
  way: 'slow' as ContactWay,
  moment: 0,
  playing: false,
  tour: null,
  tweens: {},
};

/**
 * The pose for words that are announced: where an ease the reader started will end, so the angles
 * passed on the way are not read out. The narration's sweeps are slow and shown as they go.
 */
export const settledPose = (s: Pick<SimState, 'knee' | 'hip' | 'tour' | 'tweens'>) => {
  const { knee, hip } = s.tour ? {} : s.tweens;
  return { knee: knee?.to ?? s.knee, hip: hip?.to ?? s.hip };
};

export const useSimStore = create<SimState>()((set, get) => ({
  ...neutral,
  setKnee: (knee) => set({ knee }),
  setHip: (hip) => set({ hip }),
  setWay: (way) => set({ way }),
  setMoment: (moment) => set({ moment }),
  // Play and an ease would both set the moment: the last one asked for wins (see `addTween`).
  setPlaying: (playing) =>
    set((s) => {
      const { moment: _, ...tweens } = s.tweens;
      return { playing, tweens };
    }),
  playContact: (dtSec) =>
    set((s) => (s.playing ? { moment: advanceContact(s.moment, dtSec) } : {})),
  toggleLayer: (layer) => set((s) => ({ layers: { ...s.layers, [layer]: !s.layers[layer] } })),
  toggleLabels: () => set((s) => ({ labels: !s.labels })),
  toggleTension: () => set((s) => ({ tension: !s.tension })),
  select: (selected) => set({ selected }),
  setView: (name) => set((s) => ({ view: { name, seq: s.view.seq + 1 } })),
  openTerm: (selected, hint, now) => {
    set((s) => ({
      selected,
      ...(hint?.camera && { view: { name: hint.camera, seq: s.view.seq + 1 } }),
      ...(hint?.kneeAngle !== undefined && { mode: 'manual' }),
    }));
    const { easeTo } = get();
    if (hint?.kneeAngle !== undefined) easeTo('kneeAngle', hint.kneeAngle, now);
    if (hint?.hipDrop !== undefined) easeTo('hipDrop', hint.hipDrop, now);
  },
  // A knee tween would fight the stride, and a stopped stride leaves the knee where it is.
  setMode: (mode) =>
    set((s) => {
      const { knee: _, ...tweens } = s.tweens;
      return { mode, phase: 0, tweens };
    }),
  advanceGait: (dtSec, gait, now) => {
    const { mode, phase, knee, tweens, easeTo } = get();
    const curve = mode === 'manual' ? undefined : gait[mode];
    if (!curve) return;
    if (phase === 0) {
      if (tweens.knee) return;
      const start = gaitAngle(curve.keyframes, 0);
      if (knee !== start) return easeTo('kneeAngle', start, now);
    }
    // A stride that wraps to exactly 0 is at 1, the same place: 0 would start it over.
    const next = advancePhase(phase, dtSec) || Math.ceil(phase);
    set({ phase: next, knee: gaitAngle(curve.keyframes, next) });
  },
  enterTourStep: (step, enter, now) => {
    if (enter.mode) get().setMode(enter.mode);
    set((s) => ({
      tour: { step, line: 0, status: 'playing' },
      selected: null,
      ...(enter.camera && { view: { name: enter.camera, seq: s.view.seq + 1 } }),
      ...(enter.highlight !== undefined && { highlight: enter.highlight }),
      ...(enter.showTension !== undefined && { tension: enter.showTension }),
      ...(enter.way && { way: enter.way }),
    }));
    const { addTween } = get();
    if (enter.kneeAngle !== undefined && get().mode === 'manual')
      addTween('kneeAngle', enter.kneeAngle, ENTER_MS, now);
    if (enter.hipDrop !== undefined) addTween('hipDrop', enter.hipDrop, ENTER_MS, now);
    if (enter.moment !== undefined) addTween('moment', enter.moment, ENTER_MS, now);
  },
  setTourLine: (line) => set((s) => (s.tour ? { tour: { ...s.tour, line } } : {})),
  setTourStatus: (status) => set((s) => (s.tour ? { tour: { ...s.tour, status } } : {})),
  setHighlight: (highlight) => set({ highlight }),
  addTween: (param, to, ms, now) =>
    set((s) => {
      const key = POSE_KEY[param];
      return {
        tweens: { ...s.tweens, [key]: { from: s[key], to, t0: now, ms } },
        ...(key === 'moment' && { playing: false }),
      };
    }),
  easeTo: (param, to, now) => {
    if (!reducedMotion()) return get().addTween(param, to, ENTER_MS, now);
    set((s) => {
      const { [POSE_KEY[param]]: _, ...tweens } = s.tweens;
      return { [POSE_KEY[param]]: to, tweens };
    });
  },
  tick: (now) => {
    const { tweens } = get();
    const keys = Object.keys(tweens) as PoseKey[];
    if (keys.length === 0) return;
    const next: Partial<Record<PoseKey, Tween>> = {};
    const pose: Partial<Record<PoseKey, number>> = {};
    for (const key of keys) {
      const tw = tweens[key];
      if (!tw) continue;
      const { value, done } = tweenAt(tw, now);
      // The start of a stride need not be a slider step, so an ease ends on its exact target.
      pose[key] = done ? tw.to : snap[key](value);
      if (!done) next[key] = tw;
    }
    set({ ...pose, tweens: next });
  },
  userPause: (fights) =>
    set((s) => {
      const tweens = { ...s.tweens };
      if (fights) delete tweens[fights];
      return s.tour?.status === 'playing'
        ? { tour: { ...s.tour, status: 'userPaused' }, tweens }
        : { tweens };
    }),
  stopTour: () => set({ tour: null, highlight: null, tweens: {} }),
  reset: () => set(neutral),
}));
