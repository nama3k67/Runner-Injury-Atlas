import type { Simulation } from '@atlas/content-schema';
import { type GaitKeyframe, gaitAngle, touchdownVerdict } from '@atlas/sim';
import { type RunMode, useSimStore } from '../simStore';
import { Inline } from './RichText';

type Gait = Simulation['gait'];
type GaitMode = keyof Gait;

// Labels and colours from legacy v0.3.
export const RUN_MODES: readonly { mode: RunMode; label: string }[] = [
  { mode: 'manual', label: 'Tay' },
  { mode: 'flat', label: 'Đường phẳng' },
  { mode: 'down', label: 'Xuống dốc' },
  { mode: 'fast', label: 'Chạy nhanh' },
];
const COLOUR: Readonly<Record<GaitMode, string>> = {
  flat: '#7cc4f5',
  down: '#f5a524',
  fast: '#34d399',
};
const GAIT_MODES = ['flat', 'down', 'fast'] as const satisfies readonly GaitMode[];
const label = (m: RunMode) => RUN_MODES.find((r) => r.mode === m)?.label ?? m;
const WHERE: Readonly<Record<ReturnType<typeof touchdownVerdict>['where'], string>> = {
  below: 'duỗi hơn vùng ép',
  in: 'trong vùng ép',
  above: 'đã gập quá vùng ép',
};

// The SVG stretches to the box (preserveAspectRatio="none"), so text and dots are HTML laid
// over it in percent; they would be squashed inside the SVG on a phone.
const DEG_MAX = 130;
// Starts at 9%, so the touchdown dot clears the degree ticks on a phone.
const X = (phase: number) => 9 + phase * 89;
const Y = (deg: number) => 94 - (deg / DEG_MAX) * 86;
const GRID = [0, 30, 60, 90, 120];
const pct = (n: number) => `${n.toFixed(2)}%`;

/** SVG path of the curve between two stride phases. */
function curve(keyframes: readonly GaitKeyframe[], from: number, to: number): string {
  const n = Math.max(2, Math.ceil((to - from) * 200));
  return Array.from({ length: n + 1 }, (_, i) => {
    const phase = from + ((to - from) * i) / n;
    return `${i ? 'L' : 'M'}${X(phase).toFixed(2)},${Y(gaitAngle(keyframes, phase)).toFixed(2)}`;
  }).join('');
}

export function GaitChart({ sim }: { sim: Simulation }) {
  const mode = useSimStore((s) => s.mode);
  // Tay still shows one curve, so the chart reads before any click; only a run mode animates.
  const shown: GaitMode = mode === 'manual' ? 'flat' : mode;
  const { stanceEnd, keyframes } = sim.gait[shown];
  const zone = sim.impingementZone;
  const verdict = touchdownVerdict(keyframes, zone);

  return (
    <figure className="gait" data-testid="gait-chart" data-mode={mode}>
      <figcaption className="gait-head">
        <h3>Góc gối trong một chu kỳ bước chạy</h3>
        <span className="note">{sim.note}</span>
      </figcaption>
      <p className={`gait-verdict ${verdict.where}`} data-testid="gait-verdict">
        {label(shown)} — tiếp đất ~{verdict.deg}°: {WHERE[verdict.where]}
      </p>
      <div className="gait-legend">
        <fieldset aria-label="Đường cong trên biểu đồ">
          {GAIT_MODES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              className={m === shown ? 'on' : undefined}
              onClick={() => {
                const { userPause, setMode } = useSimStore.getState();
                userPause('knee');
                setMode(m);
              }}
            >
              <i style={{ background: COLOUR[m] }} aria-hidden />
              {label(m)}
            </button>
          ))}
        </fieldset>
        <span className="gait-zone-key">
          <i aria-hidden />
          vùng ép {zone.minDeg}–{zone.maxDeg}°
        </span>
      </div>
      <div className="gait-plot">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="img"
          aria-label={`Góc gối theo chu kỳ bước chạy của ba chế độ chạy. Đang tô đậm: ${label(shown)}. Vùng ép tô đỏ trong pha chạm đất.`}
        >
          <rect
            x={X(0)}
            y={Y(DEG_MAX)}
            width={X(stanceEnd) - X(0)}
            height={Y(0) - Y(DEG_MAX)}
            fill="rgba(255, 255, 255, 0.05)"
            data-testid="gait-stance"
          />
          <rect
            x={X(0)}
            y={Y(zone.maxDeg)}
            width={X(stanceEnd) - X(0)}
            height={Y(zone.minDeg) - Y(zone.maxDeg)}
            fill="rgba(239, 68, 68, 0.22)"
            data-testid="gait-zone"
          />
          {GRID.map((d) => (
            <line key={d} x1={X(0)} x2={X(1)} y1={Y(d)} y2={Y(d)} stroke="#1c2a42" />
          ))}
          <line
            x1={X(stanceEnd)}
            x2={X(stanceEnd)}
            y1={Y(DEG_MAX)}
            y2={Y(0)}
            stroke="#3a4a66"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
          {/* The highlighted curve last, so it is drawn on top. */}
          {[...GAIT_MODES.filter((m) => m !== shown), shown].map((m) => {
            const on = m === shown;
            const g = sim.gait[m];
            return (
              <g
                key={m}
                fill="none"
                stroke={COLOUR[m]}
                strokeWidth={on ? 3 : 1.2}
                opacity={on ? 1 : 0.3}
              >
                <path
                  d={curve(g.keyframes, 0, g.stanceEnd)}
                  vectorEffect="non-scaling-stroke"
                  data-mode={m}
                  data-active={on || undefined}
                />
                {/* Swing values are illustrative (only touchdown is sourced): drawn dashed and fainter. */}
                <path
                  d={curve(g.keyframes, g.stanceEnd, 1)}
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray="4 4"
                  opacity={0.55}
                  data-swing={m}
                />
              </g>
            );
          })}
        </svg>
        {GRID.map((d) => (
          <span key={d} className="gait-tick" style={{ top: pct(Y(d)) }}>
            {d}°
          </span>
        ))}
        <span className="gait-phase" style={{ left: pct(X(0)) }}>
          Pha chịu lực
        </span>
        <span className="gait-phase dim" style={{ left: pct(X((1 + stanceEnd) / 2)) }}>
          Pha bay
        </span>
        <i
          className="gait-dot"
          data-testid="gait-touchdown"
          style={{ left: pct(X(0)), top: pct(Y(verdict.deg)), background: COLOUR[shown] }}
        />
        {mode !== 'manual' && <CurrentPoint />}
      </div>
      <div className="gait-axis" data-testid="gait-axis">
        <span style={{ left: pct(X(0)) }}>Tiếp đất</span>
        <span style={{ left: pct(X(stanceEnd)) }}>Nhấc chân</span>
        <span style={{ left: pct(X(1)) }}>Tiếp đất kế</span>
      </div>
      <p className="gait-msg" data-testid="gait-msg">
        {mode === 'manual' ? (
          'Bấm một chế độ chạy để xem gối đi qua vùng ép lúc nào.'
        ) : (
          <Inline text={sim.gait[mode].explanation} />
        )}
      </p>
    </figure>
  );
}

/** Where the knee is in the stride now. Its own subscriber, so the curves do not re-render. */
function CurrentPoint() {
  const phase = useSimStore((s) => s.phase);
  const knee = useSimStore((s) => s.knee);
  return (
    <i
      className="gait-dot now"
      data-testid="gait-now"
      style={{ left: pct(X(phase)), top: pct(Y(knee)) }}
    />
  );
}
