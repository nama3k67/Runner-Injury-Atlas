import { useCapture } from '../analytics';
import { toggleTheme } from '../theme';
import { Button } from './Button';

const ICON = {
  viewBox: '0 0 24 24',
  width: 18,
  height: 18,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/**
 * Names the look it switches to (HOME-4). Both names are in the markup and CSS shows one, so the
 * prerendered page is right before React starts. On a phone the name is for screen readers only.
 */
export function ThemeSwitch() {
  const capture = useCapture();
  return (
    <Button onClick={() => capture('theme_changed', { theme: toggleTheme() })}>
      <span className="flex items-center gap-2 night:hidden">
        <svg {...ICON} aria-hidden>
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        </svg>
        <span className="max-phone:sr-only">Giao diện đêm</span>
      </span>
      <span className="hidden items-center gap-2 night:flex">
        <svg {...ICON} aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
        <span className="max-phone:sr-only">Giao diện sáng</span>
      </span>
    </Button>
  );
}
