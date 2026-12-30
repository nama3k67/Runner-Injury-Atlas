import type { KneeSimulation } from '@atlas/content-schema';
import { type GaitKeyframe, gaitAngle, touchdownVerdict } from '@atlas/sim';
import { useEffect, useRef, useState } from 'react';
import { modelFor } from '../models/registry';
import { gaitModesOf, RUN_MODE_LABEL } from '../runModes';
import { useSimStore } from '../simStore';

const WHERE: Readonly<Record<ReturnType<typeof touchdownVerdict>['where'], string>> = {
  below: 'duỗi hơn',
  in: 'trong',
  above: 'đã gập quá',
};

const DEG_MAX = 130;
const GRID = [0, 30, 60, 90, 120];
// The plot inside the SVG, in px. The SVG is drawn at the box's real width, never scaled, so its
// text stays 13 px and its dots stay round at every width.
const HEIGHT = 190;
const LEFT = 44;
const RIGHT = 8;
const TOP = 10;
const BOTTOM = 162;
const y = (deg: number) => BOTTOM - (deg / DEG_MAX) * (BOTTOM - TOP);
/** Until the box is measured: server render, and no JavaScript. */
const FALLBACK_WIDTH = 880;

/** SVG path of the curve between two stride phases. */
function curve(
  keyframes: readonly GaitKeyframe[],
  x: (phase: number) => number,
  from: number,
  to: number,
): string {
  const n = Math.max(2, Math.ceil((to - from) * 200));
  return Array.from({ length: n + 1 }, (_, i) => {
    const phase = from + ((to - from) * i) / n;
    return `${i ? 'L' : 'M'}${x(phase).toFixed(1)},${y(gaitAngle(keyframes, phase)).toFixed(1)}`;
  }).join('');
}

/** The knee through one stride, for the chosen run mode only (GaitChart in the guide). */
export function GaitChart({ sim }: { sim: KneeSimulation }) {
  const mode = useSimStore((s) => s.mode);
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  useEffect(() => {
    if (!svg.current) return;
    const size = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(200, Math.round(entry.contentRect.width)));
    });
    size.observe(svg.current);
    return () => size.disconnect();
  }, []);

  // With no run mode the chart still shows the injury's first curve; only a run mode animates.
  const shown = mode !== 'manual' && sim.gait[mode] ? mode : gaitModesOf(sim.gait)[0];
  const active = shown && sim.gait[shown];
  if (!shown || !active) return null; // the schema requires at least one mode
  const { stanceEnd, keyframes } = active;
  const { zone: zoneName } = modelFor(sim).copy;
  const zone = modelFor(sim).zone(sim);
  const verdict = touchdownVerdict(keyframes, zone);
  const label = RUN_MODE_LABEL[shown];
  const x = (phase: number) => LEFT + phase * (width - LEFT - RIGHT);
  const stance = x(stanceEnd) - x(0);

  return (
    <figure
      className="mx-0 mt-4 mb-0 rounded-2xl border border-line bg-panel px-[22px] py-5 max-phone:px-4"
      data-testid="gait-chart"
      data-mode={mode}
    >
      <figcaption>
        <h3 className="m-0 text-[17px] leading-[1.35] font-bold">Góc gối trong một bước chạy</h3>
        <p className="mt-1 mb-2 max-w-(--text-max) text-[15px] text-muted">
          <strong className="text-text" data-testid="gait-verdict">
            {label}: tiếp đất ở khoảng {verdict.deg}°, {WHERE[verdict.where]} {zoneName}.
          </strong>{' '}
          Dải đỏ là {zoneName} {zone.minDeg}–{zone.maxDeg}° trong lúc chân chạm đất. Đường cong và
          các con số là minh họa, không phải số đo; nét đứt là lúc chân trên không.
        </p>
      </figcaption>
      <svg
        ref={svg}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        height={HEIGHT}
        className="block w-full text-[13px] font-semibold"
        role="img"
        aria-label={`Góc gối khi chạy, ${label.toLowerCase()}: tiếp đất ở khoảng ${verdict.deg} độ, ${WHERE[verdict.where]} ${zoneName} ${zone.minDeg} đến ${zone.maxDeg} độ.`}
      >
        <rect
          x={x(0)}
          y={TOP}
          width={stance}
          height={BOTTOM - TOP}
          className="fill-panel2"
          data-testid="gait-stance"
        />
        <rect
          x={x(0)}
          y={y(zone.maxDeg)}
          width={stance}
          height={y(zone.minDeg) - y(zone.maxDeg)}
          className="fill-press-soft"
          data-testid="gait-zone"
        />
        {GRID.map((deg) => (
          <g key={deg}>
            <line x1={x(0)} x2={x(1)} y1={y(deg)} y2={y(deg)} className="stroke-line" />
            <text x={LEFT - 8} y={y(deg)} dy="0.35em" textAnchor="end" className="fill-muted">
              {deg}°
            </text>
          </g>
        ))}
        <g fill="none" className="stroke-chart-line" strokeWidth={3}>
          <path d={curve(keyframes, x, 0, stanceEnd)} data-mode={shown} data-testid="gait-curve" />
          {/* Swing values are illustrative (only the stance is sourced): dashed and fainter. */}
          <path
            d={curve(keyframes, x, stanceEnd, 1)}
            strokeDasharray="5 6"
            opacity={0.6}
            data-testid="gait-swing"
          />
        </g>
        <text x={x(0)} y={HEIGHT - 8} className="fill-muted">
          Chạm đất
        </text>
        <text x={x(stanceEnd) + 6} y={HEIGHT - 8} className="fill-muted">
          Trên không
        </text>
        <circle
          cx={x(0)}
          cy={y(verdict.deg)}
          r={5}
          className="fill-chart-line"
          data-testid="gait-touchdown"
        />
        {mode !== 'manual' && <CurrentPoint x={x} />}
      </svg>
      <p className="mt-2 mb-0 max-w-(--text-max) text-[14px] text-muted">{sim.note}</p>
    </figure>
  );
}

/** Where the knee is in the stride now. Its own subscriber, so the curve does not re-render. */
function CurrentPoint({ x }: { x: (phase: number) => number }) {
  const phase = useSimStore((s) => s.phase);
  const knee = useSimStore((s) => s.knee);
  return (
    <circle
      cx={x(phase)}
      cy={y(knee)}
      r={6}
      strokeWidth={2}
      className="fill-text stroke-panel"
      data-testid="gait-now"
    />
  );
}
