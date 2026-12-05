import type { Tour } from '@atlas/content-schema';

// Pure tour logic, ported from legacy v0.3 (runStep, advance, pickVoice, stepTweens).

export interface TourCursor {
  step: number;
  line: number;
}

/** Where the tour goes after a line finishes. */
export const afterLine = (tour: Tour, c: TourCursor): TourCursor | 'end' => {
  const lines = tour.steps[c.step]?.lines.length ?? 0;
  if (c.line + 1 < lines) return { step: c.step, line: c.line + 1 };
  if (c.step + 1 < tour.steps.length) return { step: c.step + 1, line: 0 };
  return 'end';
};

type StepEnter = Tour['steps'][number]['enter'];

/** The scene at step `i` (clamped) when stepping through from the start: each step overrides what it sets. */
export const enterAt = (tour: Tour, i: number): StepEnter => {
  const scene: StepEnter = {};
  for (const s of tour.steps.slice(0, Math.max(0, Math.min(tour.steps.length - 1, i)) + 1))
    Object.assign(scene, s.enter);
  return scene;
};

/**
 * `userPaused`: the reader took a control; `awayPaused`: the page was hidden. Both captions say
 * why the tour stopped.
 */
export type TourStatus = 'playing' | 'paused' | 'userPaused' | 'awayPaused' | 'ended';

/**
 * The side panel's tour button: it starts the tour, then pauses and resumes it like the tour
 * bar's button. Leaving the tour is only the bar's ✕, so the big button never loses the reader's
 * place.
 */
export const tourButtonLabel = (status: TourStatus | undefined, minutes: number): string => {
  if (status === undefined) return `▶ Nghe thuyết minh · ${minutes} phút`;
  if (status === 'playing') return '⏸ Tạm dừng thuyết minh';
  if (status === 'ended') return '▶ Nghe lại từ đầu';
  return '▶ Nghe tiếp';
};

/** "Previous" restarts the current step once it has moved past its first line (v0.3). */
export const previousStep = (c: TourCursor): number =>
  c.line > 0 ? c.step : Math.max(0, c.step - 1);

interface Voice {
  lang: string;
  name: string;
}

/** A Vietnamese voice, preferring the better-sounding network ones. */
export const pickVietnameseVoice = <V extends Voice>(voices: readonly V[]): V | null => {
  const vi = voices.filter((v) => /^vi([-_]|$)/i.test(v.lang));
  return vi.find((v) => /google|natural|online/i.test(v.name)) ?? vi[0] ?? null;
};

/** How long a caption stays up when no voice reads it. */
export const readingMs = (text: string): number => Math.max(2200, text.length * 68);

// Pauses from v0.3: after a line, and before the next step.
export const LINE_GAP_MS = 280;
export const STEP_GAP_MS = 700;

/**
 * The tour's length in whole minutes, never 0, for the start button. Each line counts its
 * recorded length when the chosen voice has one (`recorded`: that voice's manifest lines),
 * else its caption time, plus the pauses between lines and steps.
 */
export const tourMinutes = (
  tour: Tour,
  recorded: Readonly<Record<string, { durationMs?: number }>> | undefined,
): number => {
  const lines = tour.steps.flatMap((s) => s.lines);
  const ms =
    lines.reduce((sum, l) => sum + (recorded?.[l.id]?.durationMs ?? readingMs(l.text)), 0) +
    Math.max(0, lines.length - 1) * LINE_GAP_MS +
    Math.max(0, tour.steps.length - 1) * STEP_GAP_MS;
  return Math.max(1, Math.round(ms / 60_000));
};

/** The parts of the audio element a line uses; the app passes its one shared player. */
export type LineAudio = Pick<HTMLAudioElement, 'src' | 'onended' | 'onerror' | 'play' | 'pause'>;

/** The browser's speech engine, reduced to what a line needs. */
export interface Speaker {
  /** Read `text` in a Vietnamese voice; `onEnd` runs when it ends or fails. False: no such voice. */
  speak(text: string, onEnd: () => void): boolean;
  cancel(): void;
}

/** Some engines never fire `end`: move on after this long anyway (v0.3 safety timer). */
const safetyMs = (text: string) => readingMs(text) * 2.4 + 4000;

/**
 * Read one tour line: its recorded file when there is one; the browser's voice when there is
 * none or it fails; a timed caption when there is no Vietnamese voice either. Calls `onDone`
 * once. The returned cancel silences the line, and `onDone` is then never called.
 */
export const readLine = (
  text: string,
  url: string | null,
  audio: LineAudio,
  speaker: Speaker,
  onDone: () => void,
): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let finished = false;
  let speaking = false;
  let fellBack = false;
  const done = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    onDone();
  };
  const readWithBrowser = () => {
    if (finished || fellBack) return;
    fellBack = true;
    clearTimeout(timer);
    speaking = speaker.speak(text, done);
    timer = setTimeout(done, speaking ? safetyMs(text) : readingMs(text));
  };

  if (url) {
    // A missing or broken file reads the line with the browser's voice; the tour goes on.
    audio.onended = done;
    audio.onerror = readWithBrowser;
    audio.src = url;
    audio.play().catch(readWithBrowser);
    timer = setTimeout(done, safetyMs(text));
  } else {
    readWithBrowser();
  }
  return () => {
    finished = true;
    clearTimeout(timer);
    if (url) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    }
    if (speaking) speaker.cancel();
  };
};

export interface Tween {
  from: number;
  to: number;
  t0: number;
  ms: number;
}

/** Cosine ease-in-out, as v0.3. */
export const tweenAt = (tw: Tween, now: number): { value: number; done: boolean } => {
  const t = Math.min(1, Math.max(0, (now - tw.t0) / tw.ms));
  const e = (1 - Math.cos(Math.PI * t)) / 2;
  return { value: tw.from + (tw.to - tw.from) * e, done: t >= 1 };
};
