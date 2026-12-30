import type { Tour } from '@atlas/content-schema';
import { useEffect, useRef, useState } from 'react';
import { useCapture, useLog } from '../analytics';
import { reducedMotion } from '../motion';
import {
  audioPlayer,
  audioUrl,
  BROWSER_VOICE,
  loadNarration,
  useNarration,
  voiceGroups,
} from '../narration';
import { type TourState, useSimStore } from '../simStore';
import {
  afterLine,
  enterAt,
  LINE_GAP_MS,
  pickVietnameseVoice,
  previousStep,
  readLine,
  type Speaker,
  STEP_GAP_MS,
  type TourStatus,
  tourButtonLabel,
  tourMinutes,
} from '../tour';
import { Button } from './Button';
import { Popover } from './Popover';

// Captions always show: devices without a Vietnamese voice advance them on a timer (#17).
// ponytail: v0.3's reading-rate button is left out; add if readers ask.

const END_TEXT =
  'Hết phần thuyết minh. Bấm "Nghe lại từ đầu", hoặc thoát thuyết minh để tự khám phá.';
const USER_PAUSE_TEXT =
  'Đã tạm dừng vì bạn đang tự điều khiển. Bấm "Nghe tiếp" khi muốn nghe tiếp.';
const AWAY_PAUSE_TEXT = 'Đã tạm dừng khi bạn rời trang. Bấm "Nghe tiếp" khi muốn nghe tiếp.';
const NO_VOICE_TEXT =
  'Thiết bị này chưa có giọng đọc tiếng Việt, nên trang đang chạy phụ đề tự động. Cài giọng "Tiếng Việt" trong phần cài đặt giọng nói của hệ điều hành để nghe được.';

type TourAction = NonNullable<Tour['steps'][number]['lines'][number]['actions']>[number];

const vietnameseVoice = (): SpeechSynthesisVoice | null =>
  typeof speechSynthesis === 'undefined' ? null : pickVietnameseVoice(speechSynthesis.getVoices());

const browserSpeaker: Speaker = {
  speak(text, onEnd) {
    const voice = vietnameseVoice();
    if (!voice) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice.lang;
    u.voice = voice;
    u.onend = onEnd;
    u.onerror = onEnd;
    speechSynthesis.speak(u);
    return true;
  },
  cancel: () => speechSynthesis.cancel(),
};

/**
 * Play step `i` (clamped) from its first line. Moving on to the next step keeps the pose the last
 * line left; any other move (a dot, back, a restart) rebuilds the scene up to that step, so a step
 * never inherits the camera, run mode or tension view of one it skipped.
 */
const goToStep = (tour: Tour, i: number) => {
  const step = Math.max(0, Math.min(tour.steps.length - 1, i));
  const from = useSimStore.getState().tour?.step;
  const enter =
    from !== undefined && step === from + 1 ? tour.steps[step]?.enter : enterAt(tour, step);
  if (enter) useSimStore.getState().enterTourStep(step, enter, performance.now());
};

/** Play or pause; an ended tour starts over. */
const toggleTour = (tour: Tour) => {
  const { tour: state, setTourStatus } = useSimStore.getState();
  if (!state) return;
  if (state.status === 'ended') goToStep(tour, 0);
  else setTourStatus(state.status === 'playing' ? 'paused' : 'playing');
};

/**
 * The narration, at the top of the panel: its button, and while it plays the line being read and
 * the way around the steps. Nothing of it covers the model.
 */
export function Narration({ tour, slug }: { tour: Tour; slug: string }) {
  const state = useSimStore((s) => s.tour);
  const voiceId = useNarration((s) => s.voice);
  const manifest = useNarration((s) => s.manifest);
  const on = state !== null;
  const step = state?.step;
  const line = state?.line;
  const status = state?.status;
  const [noVoiceNote, setNoVoiceNote] = useState(false);
  const main = useRef<HTMLButtonElement>(null);
  const minutes = tourMinutes(tour, manifest?.voices[voiceId]?.lines);
  const capture = useCapture();
  const log = useLog();

  useEffect(() => {
    const { voice, manifest } = useNarration.getState();
    if (!on || vietnameseVoice() || (manifest && voice !== BROWSER_VOICE)) return;
    setNoVoiceNote(true);
    const t = setTimeout(() => setNoVoiceNote(false), 9000);
    return () => clearTimeout(t);
  }, [on]);

  useEffect(() => {
    if (!on) return;
    const hide = () => {
      if (document.hidden && useSimStore.getState().tour?.status === 'playing')
        useSimStore.getState().setTourStatus('awayPaused');
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [on]);

  // Read the current line, then move on. Pausing, stopping or moving re-runs this, and the
  // cleanup silences the old line.
  useEffect(() => {
    if (step === undefined || line === undefined || status !== 'playing') return;
    const text = tour.steps[step]?.lines[line];
    if (!text) return;
    const sim = useSimStore.getState();
    const act = (a: TourAction) => {
      if (a.type === 'highlight') sim.setHighlight(a.structure);
      else if (a.type === 'mode') sim.setMode(a.mode);
      else if (a.type === 'way') sim.setWay(a.way);
      else if (a.type === 'play') sim.setPlaying(true);
      else sim.addTween(a.param, a.to, a.ms, performance.now());
    };
    const later: ReturnType<typeof setTimeout>[] = [];
    for (const a of text.actions ?? []) {
      if (a.afterMs) later.push(setTimeout(() => act(a), a.afterMs));
      else act(a);
    }

    const next = afterLine(tour, { step, line });
    const move = () => {
      const s = useSimStore.getState();
      if (next === 'end') s.setTourStatus('ended');
      else if (next.step === step) s.setTourLine(next.line);
      else goToStep(tour, next.step);
    };
    const gap = next !== 'end' && next.step !== step ? LINE_GAP_MS + STEP_GAP_MS : LINE_GAP_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const url = audioUrl(slug, manifest, voiceId, text.id);
    const cancel = readLine(text.text, url, audioPlayer(), browserSpeaker, () => {
      timer = setTimeout(move, gap);
    });
    return () => {
      cancel();
      clearTimeout(timer);
      later.forEach(clearTimeout);
    };
  }, [tour, slug, step, line, status, voiceId, manifest]);

  const start = () => {
    capture('tour_started', { injury_slug: slug, total_steps: tour.steps.length });
    log('info', 'tour started', { injury_slug: slug, total_steps: tour.steps.length });
    goToStep(tour, 0);
    // One column: the pinned model on top, the line being read right under it.
    document.querySelector('.viewer')?.scrollIntoView({
      behavior: reducedMotion() ? 'auto' : 'smooth',
      block: matchMedia('(max-width: 900px)').matches ? 'start' : 'nearest',
    });
  };
  const stop = () => {
    if (!state) return;
    capture('tour_exited', {
      injury_slug: slug,
      step: state.step + 1,
      total_steps: tour.steps.length,
      completed: state.status === 'ended',
    });
    useSimStore.getState().stopTour();
    // The button pressed is gone; the keyboard goes on from the one that starts the narration.
    main.current?.focus();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2" data-testid="tour-row">
        <Button
          ref={main}
          variant="primary"
          size="lg"
          fullWidth
          onClick={() => (state ? toggleTour(tour) : start())}
        >
          {tourButtonLabel(status, minutes)}
        </Button>
        <Popover size="lg" label={<GearIcon />} title="Cài đặt thuyết minh">
          <VoiceMenu slug={slug} />
        </Popover>
      </div>
      {state && <Reading tour={tour} state={state} noVoiceNote={noVoiceNote} onStop={stop} />}
    </div>
  );
}

const PAUSE_TEXT: Partial<Record<TourStatus, string>> = {
  ended: END_TEXT,
  userPaused: USER_PAUSE_TEXT,
  awayPaused: AWAY_PAUSE_TEXT,
};

/** The line being read (or why it stopped), and the steps. */
function Reading({
  tour,
  state,
  noVoiceNote,
  onStop,
}: {
  tour: Tour;
  state: TourState;
  noVoiceNote: boolean;
  onStop: () => void;
}) {
  const current = tour.steps[state.step];
  return (
    // Escape is a shortcut; every action also has a button.
    <section
      className="flex flex-col gap-1 rounded-xl bg-panel2 px-4 pt-2"
      aria-label="Thuyết minh"
      data-testid="tour"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onStop();
      }}
    >
      <div className="-mr-2 flex items-center gap-1.5">
        <span className="mr-auto text-[14px] text-muted" data-testid="tour-title">
          {state.step + 1}/{tour.steps.length} · {current?.title}
        </span>
        <Button
          aria-label="Đoạn trước"
          title="Đoạn trước"
          onClick={() => goToStep(tour, previousStep(state))}
        >
          ⏮
        </Button>
        <Button
          aria-label="Đoạn sau"
          title="Đoạn sau"
          onClick={() => goToStep(tour, state.step + 1)}
        >
          ⏭
        </Button>
        <Button aria-label="Thoát thuyết minh" title="Thoát thuyết minh" onClick={onStop}>
          ✕
        </Button>
      </div>
      <p className="m-0 min-h-18" aria-live="polite" data-testid="tour-caption">
        {PAUSE_TEXT[state.status] ?? current?.lines[state.line]?.text}
      </p>
      {noVoiceNote && <p className="m-0 text-[14px] text-warn">{NO_VOICE_TEXT}</p>}
      <ol className="tour-dots" aria-label="Các bước">
        {tour.steps.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              className={i < state.step ? 'done' : i === state.step ? 'cur' : undefined}
              aria-label={`Bước ${i + 1}: ${s.title}`}
              aria-current={i === state.step ? 'step' : undefined}
              onClick={() => goToStep(tour, i)}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Voice menu (ADR 0014, decision 6). Shown only when this injury has recorded voices. */
export function VoiceMenu({ slug }: { slug: string }) {
  const voice = useNarration((s) => s.voice);
  const manifest = useNarration((s) => s.manifest);
  useEffect(() => {
    void loadNarration(slug);
  }, [slug]);

  const groups = voiceGroups(manifest);
  if (!groups.length) return null;
  return (
    <div className="ctl">
      <label>
        <span className="ctl-head">Giọng đọc</span>
        <select value={voice} onChange={(e) => useNarration.getState().setVoice(e.target.value)}>
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </optgroup>
          ))}
          <option value={BROWSER_VOICE}>Giọng của trình duyệt</option>
        </select>
      </label>
      <p className="ctl-sub">
        Các giọng có tên được tạo bằng AI với{' '}
        <a href="https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo">VieNeu-TTS</a>.
      </p>
    </div>
  );
}

/** Drawn, not the ⚙ glyph: the app's font has no ⚙, and a fallback font sat it off-centre. */
function GearIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      aria-hidden
    >
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </svg>
  );
}
