import type { Tour } from '@atlas/content-schema';
import { useEffect, useState } from 'react';
import { useCapture } from '../analytics';
import {
  audioPlayer,
  audioUrl,
  BROWSER_VOICE,
  loadNarration,
  useNarration,
  voiceGroups,
} from '../narration';
import { useSimStore } from '../simStore';
import {
  afterLine,
  enterAt,
  LINE_GAP_MS,
  pickVietnameseVoice,
  previousStep,
  readLine,
  type Speaker,
  STEP_GAP_MS,
} from '../tour';

// Captions always show: devices without a Vietnamese voice advance them on a timer (#17).
// ponytail: v0.3's reading-rate button is left out; add if readers ask.

const END_TEXT = 'Hết phần thuyết minh. Bấm ⏮ để nghe lại, hoặc ✕ để tự khám phá.';
const USER_PAUSE_TEXT = 'Đã tạm dừng vì bạn đang tự điều khiển. Bấm ▶ để nghe tiếp.';
const AWAY_PAUSE_TEXT = 'Đã tạm dừng khi bạn rời trang. Bấm ▶ để nghe tiếp.';
const NO_VOICE_TEXT =
  'Thiết bị này chưa có giọng đọc tiếng Việt, nên trang đang chạy phụ đề tự động. Cài giọng "Tiếng Việt" trong phần cài đặt giọng nói của hệ điều hành để nghe được.';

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
export const goToStep = (tour: Tour, i: number) => {
  const step = Math.max(0, Math.min(tour.steps.length - 1, i));
  const from = useSimStore.getState().tour?.step;
  const enter =
    from !== undefined && step === from + 1 ? tour.steps[step]?.enter : enterAt(tour, step);
  if (enter) useSimStore.getState().enterTourStep(step, enter, performance.now());
};

/** Play or pause, from the tour bar or the side panel; an ended tour starts over. */
export const toggleTour = (tour: Tour) => {
  const { tour: state, setTourStatus } = useSimStore.getState();
  if (!state) return;
  if (state.status === 'ended') goToStep(tour, 0);
  else setTourStatus(state.status === 'playing' ? 'paused' : 'playing');
};

export function TourPlayer({ tour, slug }: { tour: Tour; slug: string }) {
  const state = useSimStore((s) => s.tour);
  const voiceId = useNarration((s) => s.voice);
  const manifest = useNarration((s) => s.manifest);
  const on = state !== null;
  const step = state?.step;
  const line = state?.line;
  const status = state?.status;
  const [noVoiceNote, setNoVoiceNote] = useState(false);
  const capture = useCapture();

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
    const now = performance.now();
    for (const a of text.actions ?? []) {
      if (a.type === 'highlight') sim.setHighlight(a.structure);
      else sim.addTween(a.param, a.to, a.ms, now);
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
    };
  }, [tour, slug, step, line, status, voiceId, manifest]);

  if (!state) return null;
  const current = tour.steps[state.step];
  const playing = state.status === 'playing';
  const caption =
    state.status === 'ended'
      ? END_TEXT
      : state.status === 'userPaused'
        ? USER_PAUSE_TEXT
        : state.status === 'awayPaused'
          ? AWAY_PAUSE_TEXT
          : current?.lines[state.line]?.text;
  const { stopTour: stop } = useSimStore.getState();
  const stopTour = () => {
    capture('tour_exited', {
      injury_slug: slug,
      step: state.step + 1,
      total_steps: tour.steps.length,
      completed: state.status === 'ended',
    });
    stop();
  };

  return (
    // Escape is a shortcut; every action also has a button.
    <section
      className="tour"
      aria-label="Thuyết minh"
      data-testid="tour"
      onKeyDown={(e) => {
        if (e.key === 'Escape') stopTour();
      }}
    >
      {noVoiceNote && <p className="tour-note">{NO_VOICE_TEXT}</p>}
      <p className="tour-cap" aria-live="polite" data-testid="tour-caption">
        {caption}
      </p>
      <div className="tour-bar">
        <button
          type="button"
          className="btn"
          aria-label="Đoạn trước"
          title="Đoạn trước"
          onClick={() => goToStep(tour, previousStep(state))}
        >
          ⏮
        </button>
        <button
          type="button"
          className="btn"
          aria-label={playing ? 'Tạm dừng' : 'Tiếp tục'}
          title={playing ? 'Tạm dừng' : 'Tiếp tục'}
          onClick={() => toggleTour(tour)}
        >
          {playing ? '⏸' : '▶'}
        </button>
        <button
          type="button"
          className="btn"
          aria-label="Đoạn sau"
          title="Đoạn sau"
          onClick={() => goToStep(tour, state.step + 1)}
        >
          ⏭
        </button>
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
        <span className="tour-title" data-testid="tour-title">
          {state.step + 1}/{tour.steps.length} · {current?.title}
        </span>
        <button
          type="button"
          className="btn"
          aria-label="Thoát thuyết minh"
          title="Thoát thuyết minh"
          onClick={stopTour}
        >
          ✕
        </button>
      </div>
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
