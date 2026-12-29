import type { ReactNode } from 'react';

const VARIANT = {
  default:
    'border-line bg-panel text-text hover:bg-panel2 aria-pressed:border-(color:--solid) aria-pressed:bg-solid aria-pressed:text-on-solid',
  /** On the 3D stage: the same in both looks. */
  stage:
    'border-stage-text/22 bg-stage-bg text-stage-text hover:border-stage-text aria-pressed:border-stage-text aria-pressed:bg-stage-text aria-pressed:text-on-action',
};

/** One small button of the group, also for a button that stands beside one ("Tùy chọn"). */
export const toggleClass = (variant: keyof typeof VARIANT) =>
  `pressable inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border-[1.5px] px-3 text-[14px] leading-[1.2] font-semibold [font-family:inherit] max-phone:min-h-11 ${VARIANT[variant]}`;

export interface ToggleOption {
  id: string;
  label: ReactNode;
  pressed: boolean;
  onPress: () => void;
}

/** A few small buttons that stay pressed: a run mode, a camera view (docs/design/guide.md). */
export function ToggleGroup({
  label,
  variant = 'default',
  options,
}: {
  /** Accessible name of the group. */
  label: string;
  variant?: keyof typeof VARIANT;
  options: readonly ToggleOption[];
}) {
  return (
    // On the stage of a phone the buttons flow in one row with "Tùy chọn", which stands beside them.
    <fieldset
      aria-label={label}
      className={`m-0 flex min-w-0 flex-wrap gap-1.5 border-0 p-0 ${variant === 'stage' ? 'max-phone:contents' : ''}`}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.pressed}
          onClick={o.onPress}
          className={toggleClass(variant)}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  );
}
