import { type ReactNode, useId } from 'react';

/** Half the native thumb: its centre stops this far from each end of the track. */
const THUMB_R = 8;

/**
 * The browser's own range input with its name and value above it (docs/design/guide.md). `zone`
 * marks a stretch of the track with the `press` colour and names it in words under the track.
 */
export function Slider({
  label,
  value,
  valueText,
  max,
  step,
  zone,
  ends,
  spoken,
  onChange,
}: {
  label: string;
  value: number;
  valueText?: ReactNode;
  /** Sliders start at 0. */
  max: number;
  step: number;
  zone?: { min: number; max: number; label: string };
  /** Names of the two ends, under the track, for a slider without a number a reader knows. */
  ends?: readonly [string, string];
  /** What a screen reader says for the value, instead of the number. */
  spoken?: string;
  onChange: (value: number) => void;
}) {
  const zoneId = useId();
  return (
    <div>
      <label className="block">
        <span className="flex items-baseline justify-between gap-3 text-[16px] leading-[1.3] font-bold">
          {label} <span className="text-[20px] text-warn">{valueText}</span>
        </span>
        <span className="relative block">
          {zone && (
            <span
              aria-hidden
              className="absolute top-[13px] h-[18px] rounded-[5px] bg-press"
              style={{
                left: `calc(${THUMB_R}px + (100% - ${2 * THUMB_R}px) * ${zone.min / max})`,
                width: `calc((100% - ${2 * THUMB_R}px) * ${(zone.max - zone.min) / max})`,
              }}
            />
          )}
          <input
            type="range"
            min={0}
            max={max}
            step={step}
            value={value}
            aria-describedby={zone && zoneId}
            aria-valuetext={spoken}
            onChange={(e) => onChange(e.target.valueAsNumber)}
            className="relative m-0 block h-11 w-full cursor-pointer accent-control"
          />
        </span>
      </label>
      {ends && (
        <span aria-hidden className="flex justify-between text-[13px] leading-[1.5] text-muted">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </span>
      )}
      {zone && (
        // The zone's words start under the zone; a zone that reaches the end is named at the end.
        <span
          className="grid text-[13px] leading-[1.5] text-muted"
          style={{
            gridTemplateColumns:
              zone.max >= max ? '1fr auto' : `${(zone.min / max) * 100}% 1fr auto`,
          }}
        >
          <span aria-hidden>0°</span>
          <span id={zoneId} className="font-semibold text-danger">
            {zone.min}–{zone.max}° {zone.label}
          </span>
          {zone.max < max && <span aria-hidden>{max}°</span>}
        </span>
      )}
    </div>
  );
}
