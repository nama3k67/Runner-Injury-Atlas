import type { Tour } from '@atlas/content-schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  afterLine,
  enterAt,
  type LineAudio,
  pickVietnameseVoice,
  previousStep,
  readingMs,
  readLine,
  tourButtonLabel,
  tourMinutes,
  tweenAt,
} from './tour';

const line = (id: string) => ({ id, text: 'Một câu đọc.' });
const tour: Tour = {
  locale: 'vi',
  steps: [
    { id: 'a', title: 'A', enter: {}, lines: [line('a1'), line('a2')] },
    { id: 'b', title: 'B', enter: {}, lines: [line('b1')] },
  ],
};

describe('afterLine', () => {
  it('moves to the next line, then the next step, then ends', () => {
    expect(afterLine(tour, { step: 0, line: 0 })).toEqual({ step: 0, line: 1 });
    expect(afterLine(tour, { step: 0, line: 1 })).toEqual({ step: 1, line: 0 });
    expect(afterLine(tour, { step: 1, line: 0 })).toBe('end');
  });
});

describe('tourButtonLabel', () => {
  it('starts the tour, then pauses and resumes it like the tour bar; it never stops it', () => {
    expect(tourButtonLabel(undefined, 2)).toBe('▶ Nghe thuyết minh · 2 phút');
    expect(tourButtonLabel('playing', 2)).toBe('⏸ Tạm dừng thuyết minh');
    for (const status of ['paused', 'userPaused', 'awayPaused'] as const)
      expect(tourButtonLabel(status, 2)).toBe('▶ Nghe tiếp');
    expect(tourButtonLabel('ended', 2)).toBe('▶ Nghe lại từ đầu');
  });
});

describe('previousStep', () => {
  it('restarts the current step after its first line, else goes back one step, never below 0', () => {
    expect(previousStep({ step: 1, line: 2 })).toBe(1);
    expect(previousStep({ step: 1, line: 0 })).toBe(0);
    expect(previousStep({ step: 0, line: 0 })).toBe(0);
  });
});

describe('pickVietnameseVoice', () => {
  const v = (lang: string, name: string) => ({ lang, name });
  it('prefers a natural or online Vietnamese voice, then any Vietnamese voice', () => {
    const plain = v('vi-VN', 'Linh');
    const google = v('vi-VN', 'Google Tiếng Việt');
    expect(pickVietnameseVoice([v('en-US', 'Google US'), plain, google])).toBe(google);
    expect(pickVietnameseVoice([v('en-US', 'Alex'), plain])).toBe(plain);
    expect(pickVietnameseVoice([v('vi_VN', 'X')])).toEqual(v('vi_VN', 'X'));
  });
  it('returns null without a Vietnamese voice', () => {
    expect(pickVietnameseVoice([v('en-US', 'Alex'), v('vie', 'not a BCP 47 tag')])).toBeNull();
    expect(pickVietnameseVoice([])).toBeNull();
  });
});

describe('readingMs', () => {
  it('grows with the text and never drops below 2.2 s', () => {
    expect(readingMs('ngắn')).toBe(2200);
    expect(readingMs('x'.repeat(100))).toBe(6800);
  });
});

describe('tourMinutes', () => {
  // 3 lines of 'Một câu đọc.' read for 2.2 s each, 2 line gaps (280 ms) and 1 step gap (700 ms).
  const captionMs = 3 * 2200 + 2 * 280 + 700;
  const long = (ms: number): Tour => ({
    locale: 'vi',
    steps: [{ id: 'a', title: 'A', enter: {}, lines: [{ id: 'a1', text: 'x'.repeat(ms / 68) }] }],
  });

  it('estimates from the lines, rounded to whole minutes', () => {
    expect(captionMs).toBe(7860);
    expect(tourMinutes(long(150_008), undefined)).toBe(3); // 2.5 min rounds up
    expect(tourMinutes(long(89_964), undefined)).toBe(1);
  });

  it('never says 0 minutes', () => {
    expect(tourMinutes(tour, undefined)).toBe(1);
  });

  it("uses each line's recorded length when the voice has it, the estimate for the rest", () => {
    const rec = { durationMs: 60_000 };
    expect(tourMinutes(tour, { a1: rec, a2: rec, b1: rec })).toBe(3);
    // b1 has no recording, so it is read for 2.2 s: 2 min + 2.2 s + gaps.
    expect(tourMinutes(tour, { a1: rec, a2: rec })).toBe(2);
    // An entry from before durations were recorded falls back to the estimate too.
    expect(tourMinutes(tour, { a1: {}, a2: {}, b1: {} })).toBe(1);
  });
});

describe('tweenAt', () => {
  const tw = { from: 0, to: 30, t0: 1000, ms: 1000 };
  it('eases from start to end and clamps outside the window', () => {
    expect(tweenAt(tw, 500)).toEqual({ value: 0, done: false });
    expect(tweenAt(tw, 1500).value).toBeCloseTo(15);
    expect(tweenAt(tw, 1500).done).toBe(false);
    expect(tweenAt(tw, 2000)).toEqual({ value: 30, done: true });
    expect(tweenAt(tw, 9000)).toEqual({ value: 30, done: true });
  });
});

describe('enterAt', () => {
  const t: Tour = {
    locale: 'vi',
    steps: [
      {
        id: 'a',
        title: 'A',
        enter: { camera: 'lateral', mode: 'manual', kneeAngle: 0, highlight: null },
        lines: [line('a1')],
      },
      {
        id: 'b',
        title: 'B',
        enter: { camera: 'knee', highlight: 'itb', showTension: true },
        lines: [line('b1')],
      },
      { id: 'c', title: 'C', enter: { mode: 'flat' }, lines: [line('c1')] },
    ],
  };
  it('is the scene that stepping through reaches: each step overrides only what it sets', () => {
    expect(enterAt(t, 0)).toEqual(t.steps[0]?.enter);
    expect(enterAt(t, 2)).toEqual({
      camera: 'knee',
      mode: 'flat',
      kneeAngle: 0,
      highlight: 'itb',
      showTension: true,
    });
  });
  it('clamps to the tour', () => {
    expect(enterAt(t, 9)).toEqual(enterAt(t, 2));
    expect(enterAt(t, -1)).toEqual(enterAt(t, 0));
  });
});

describe('readLine (#98)', () => {
  const TEXT = 'Dải chậu chày trượt qua lồi cầu ngoài khi gối gập.';
  const SAFETY_MS = readingMs(TEXT) * 2.4 + 4000;

  const setup = ({ voice = true, play = () => Promise.resolve() } = {}) => {
    const audio = { src: '', onended: null, onerror: null, play: vi.fn(play), pause: vi.fn() };
    const speaker = {
      // The stand-in keeps the engine's `end` callback so a test can fire it, or never fire it.
      onEnd: undefined as (() => void) | undefined,
      speak: vi.fn((_text: string, onEnd: () => void) => {
        speaker.onEnd = onEnd;
        return voice;
      }),
      cancel: vi.fn(),
    };
    const onDone = vi.fn();
    const fire = (handler: unknown) => (handler as (() => void) | null)?.();
    return { audio: audio as LineAudio, speaker, onDone, fire };
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('calls onDone once when the recorded file ends', async () => {
    const { audio, speaker, onDone, fire } = setup();
    readLine(TEXT, 'a.mp3', audio, speaker, onDone);
    expect(audio.src).toBe('a.mp3');
    await vi.advanceTimersByTimeAsync(10);
    fire(audio.onended);
    await vi.advanceTimersByTimeAsync(SAFETY_MS * 2);
    expect(onDone).toHaveBeenCalledOnce();
    expect(speaker.speak).not.toHaveBeenCalled();
  });

  it("reads the line with the browser's voice when the file errors", async () => {
    const { audio, speaker, onDone, fire } = setup();
    readLine(TEXT, 'a.mp3', audio, speaker, onDone);
    fire(audio.onerror);
    expect(speaker.speak).toHaveBeenCalledWith(TEXT, expect.any(Function));
    speaker.onEnd?.();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("reads the line with the browser's voice when play() rejects", async () => {
    const { audio, speaker, onDone } = setup({ play: () => Promise.reject(new Error('blocked')) });
    readLine(TEXT, 'a.mp3', audio, speaker, onDone);
    await vi.advanceTimersByTimeAsync(0);
    expect(speaker.speak).toHaveBeenCalledOnce();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('without a recording or a Vietnamese voice, calls onDone after readingMs', async () => {
    const { audio, speaker, onDone } = setup({ voice: false });
    readLine(TEXT, null, audio, speaker, onDone);
    expect(audio.play).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(readingMs(TEXT) - 1);
    expect(onDone).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('when the engine never fires end, the safety timer calls onDone', async () => {
    const { audio, speaker, onDone } = setup();
    readLine(TEXT, null, audio, speaker, onDone);
    await vi.advanceTimersByTimeAsync(SAFETY_MS - 1);
    expect(onDone).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('cancel stops a recording: onDone never runs and the audio is paused', async () => {
    const { audio, speaker, onDone, fire } = setup();
    const cancel = readLine(TEXT, 'a.mp3', audio, speaker, onDone);
    cancel();
    fire(audio.onended);
    await vi.advanceTimersByTimeAsync(SAFETY_MS * 2);
    expect(onDone).not.toHaveBeenCalled();
    expect(audio.pause).toHaveBeenCalled();
  });

  it('cancel stops the browser voice: onDone never runs and speech is cancelled', async () => {
    const { audio, speaker, onDone } = setup();
    const cancel = readLine(TEXT, null, audio, speaker, onDone);
    cancel();
    speaker.onEnd?.();
    await vi.advanceTimersByTimeAsync(SAFETY_MS * 2);
    expect(onDone).not.toHaveBeenCalled();
    expect(speaker.cancel).toHaveBeenCalledOnce();
  });
});
