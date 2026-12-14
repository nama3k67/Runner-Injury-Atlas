import type { Simulation as SimulationContent, Term, Tour } from '@atlas/content-schema';
import { bandIndex } from '@atlas/sim';
import { type CSSProperties, memo, type ReactNode, useEffect, useState } from 'react';
import { useCapture, useLog } from '../analytics';
import { modelFor } from '../models/registry';
import { useNarration } from '../narration';
import { gaitModesOf, RUN_MODE_UI } from '../runModes';
import { useSimStore } from '../simStore';
import { tourButtonLabel, tourMinutes } from '../tour';
import { Popover } from './Popover';
import { Inline } from './RichText';
import type { Props } from './Simulation';
import { TermPanel } from './TermPanel';
import { goToStep, toggleTour, VoiceMenu } from './Tour';

const KNEE_MAX_DEG = 90;

type Tab = 'controls' | 'entry';

export function Side({
  sim,
  tour,
  terms,
  injury,
}: Omit<Props, 'terms'> & { terms: ReadonlyMap<string, Term> }) {
  const [tab, setTab] = useState<Tab>('controls');
  const selected = useSimStore((s) => s.selected);
  useEffect(() => {
    if (selected !== null) setTab('entry');
  }, [selected]);

  const tabProps = (id: Tab) => ({
    id: `sim-tab-${id}`,
    role: 'tab',
    type: 'button' as const,
    'aria-selected': tab === id,
    'aria-controls': `sim-pane-${id}`,
    onClick: () => setTab(id),
  });
  const paneProps = (id: Tab) => ({
    id: `sim-pane-${id}`,
    role: 'tabpanel',
    'aria-labelledby': `sim-tab-${id}`,
    className: 'pane',
    hidden: tab !== id,
  });

  return (
    <aside className="side">
      <div className="tabs" role="tablist" aria-label="Bảng mô phỏng">
        <button {...tabProps('controls')}>Điều khiển</button>
        <button {...tabProps('entry')}>Mục từ</button>
      </div>
      <div {...paneProps('controls')}>
        <Controls sim={sim} tour={tour} slug={injury.slug} />
      </div>
      <div {...paneProps('entry')}>
        <TermPanel terms={terms} injury={injury} />
      </div>
    </aside>
  );
}

// Only this subtree subscribes to the pose, so dragging a slider never re-renders the stage.
// It answers one question, what happens at this knee angle; everything else lives elsewhere (#93).
function Controls({ sim, tour, slug }: { sim: SimulationContent; tour: Tour; slug: string }) {
  const status = useSimStore((s) => s.tour?.status);
  const knee = useSimStore((s) => Math.round(s.knee));
  const hip = useSimStore((s) => s.hip);
  const mode = useSimStore((s) => s.mode);
  const { setKnee, setHip, setMode, userPause } = useSimStore.getState();
  const capture = useCapture();
  const log = useLog();
  const minutes = useNarration((s) => tourMinutes(tour, s.manifest?.voices[s.voice]?.lines));

  const model = modelFor(sim);
  const pressure = Math.round(model.load(sim, knee, hip) * 100);
  const hipMax = model.hipMaxDeg(sim);
  const { minDeg, maxDeg } = model.zone(sim);
  // The zone is tinted on the knee slider's track (styles.css reads these).
  const zone = {
    '--zone-from': `${(minDeg / KNEE_MAX_DEG) * 100}%`,
    '--zone-to': `${(maxDeg / KNEE_MAX_DEG) * 100}%`,
  } as CSSProperties;

  return (
    <>
      <div className="tour-row">
        <button
          type="button"
          className="btn cta"
          onClick={() => {
            if (status) return toggleTour(tour);
            capture('tour_started', { injury_slug: slug, total_steps: tour.steps.length });
            log('info', 'tour started', { injury_slug: slug, total_steps: tour.steps.length });
            goToStep(tour, 0);
            document
              .querySelector('.stage')
              ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }}
        >
          {tourButtonLabel(status, minutes)}
        </button>
        <Popover className="voice" label={<GearIcon />} title="Cài đặt thuyết minh">
          <VoiceMenu slug={slug} />
        </Popover>
      </div>
      <div className="ctl">
        <label>
          <span className="ctl-head">
            Góc gập gối <span data-testid="sim-knee">{knee}°</span>
          </span>
          <input
            type="range"
            min={0}
            max={KNEE_MAX_DEG}
            step={1}
            value={knee}
            style={zone}
            aria-describedby="sim-knee-zone"
            onChange={(e) => {
              userPause('knee');
              if (mode !== 'manual') setMode('manual');
              setKnee(e.target.valueAsNumber);
            }}
          />
        </label>
        <span id="sim-knee-zone" className="sr-only">
          Dải đỏ trên thanh trượt là {model.copy.zone} {minDeg}–{maxDeg}°.
        </span>
      </div>
      <fieldset className="ctl layers modes">
        <legend>Xem gối khi chạy</legend>
        {gaitModesOf(sim.gait).map((m) => (
          <button
            key={m}
            type="button"
            className="btn"
            aria-pressed={mode === m}
            onClick={() => {
              userPause('knee');
              // The slider is the manual control: pressing the playing mode hands it back.
              setMode(mode === m ? 'manual' : m);
              if (mode !== m) capture('run_mode_selected', { injury_slug: slug, run_mode: m });
            }}
          >
            {RUN_MODE_UI[m].label}
          </button>
        ))}
      </fieldset>
      <div className="insight-card" data-testid="sim-insight-card">
        {(mode === 'manual' || model.runLoad) && (
          <div className="meter">
            <span id="sim-meter-label">{model.copy.meter}</span>
            <meter aria-labelledby="sim-meter-label" min={0} max={100} value={pressure} />
            <strong data-testid="sim-compression">{model.loadText(sim, knee, hip)}</strong>
          </div>
        )}
        <Insight sim={sim} />
      </div>
      {hipMax !== null && (
        <div className="ctl">
          <label>
            <span className="ctl-head">
              Độ sụp hông bên đối diện <span>{hip}°</span>
            </span>
            <input
              type="range"
              min={0}
              max={hipMax}
              step={0.5}
              value={hip}
              onChange={(e) => {
                userPause('hip');
                setHip(e.target.valueAsNumber);
              }}
            />
          </label>
        </div>
      )}
    </>
  );
}

/**
 * v0.3's insight box (#89): what happens at the current knee angle, or how to read a run mode
 * while one plays. The selector returns the band, not the angle, so the text (and the screen
 * reader's announcement) changes only when the band does.
 */
const Insight = memo(function Insight({ sim }: { sim: SimulationContent }) {
  const model = modelFor(sim);
  const insight = model.insight(sim);
  const view = useSimStore((s) => {
    if (s.mode !== 'manual') return s.mode;
    if (!insight) return null;
    return `${bandIndex(insight.bands, s.knee)}:${insight.hip !== undefined && s.hip >= insight.hip.minDeg}`;
  });
  if (!insight || view === null) return null;
  const { minDeg, maxDeg } = model.zone(sim);
  let body: ReactNode;
  if (view === 'flat' || view === 'down' || view === 'fast') {
    body = (
      <>
        <p>
          <strong>Đang mô phỏng: {RUN_MODE_UI[view].name}.</strong> Theo dõi biểu đồ bên dưới: chấm
          trắng là góc gối hiện tại, dải đỏ là {model.copy.zone} {minDeg}–{maxDeg}°.
        </p>
        <p>
          <Inline text={model.copy.runHint} /> Bấm lại <strong>"{RUN_MODE_UI[view].label}"</strong>{' '}
          hoặc kéo góc gối để dừng.
        </p>
      </>
    );
  } else {
    const [band, hipDropped] = view.split(':');
    const text = insight.bands[Number(band)]?.text;
    body = (
      <>
        {text && (
          <p>
            <Inline text={text} />
          </p>
        )}
        {hipDropped === 'true' && insight.hip && (
          <p data-testid="sim-insight-hip">
            <strong className="tense">+ Hông rơi từ {insight.hip.minDeg}° trở lên:</strong>{' '}
            <Inline text={insight.hip.text} />
          </p>
        )}
      </>
    );
  }
  return (
    <div className="insight" aria-live="polite" data-testid="sim-insight">
      {body}
    </div>
  );
});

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
