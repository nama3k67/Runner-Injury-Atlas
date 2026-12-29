import type { ComponentProps } from 'react';

const BASE =
  'pressable inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] px-4 text-[16px] max-phone:px-3 leading-[1.2] font-bold [font-family:inherit] has-[>svg:only-child]:px-0!';
const VARIANT = {
  primary: 'border-action bg-action text-on-action hover:border-action-hover hover:bg-action-hover',
  secondary: 'border-line-strong bg-panel text-text hover:bg-panel2',
  icon: 'w-11 border-transparent bg-transparent px-0! text-text hover:bg-panel2',
};
// An icon-only button is square.
const SIZE = {
  md: 'min-h-11 has-[>svg:only-child]:w-11',
  lg: 'min-h-12 has-[>svg:only-child]:w-12',
};

export type ButtonSize = keyof typeof SIZE;

/** The one button of the site (docs/design/guide.md). One `primary` per area. */
export function Button({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  ...props
}: Omit<ComponentProps<'button'>, 'className' | 'type'> & {
  variant?: keyof typeof VARIANT;
  size?: ButtonSize;
  fullWidth?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      className={`${BASE} ${VARIANT[variant]} ${SIZE[size]}${fullWidth ? ' w-full' : ''}`}
    />
  );
}
