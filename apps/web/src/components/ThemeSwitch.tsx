import { useCapture } from '../analytics';
import { toggleTheme } from '../theme';
import { Button } from './Button';

const ICON = {
  viewBox: '0 0 24 24',
  width: 22,
  height: 22,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
// As big as the button, so the tooltip shows wherever the pointer is on it.
const LOOK = 'w-full items-center justify-center self-stretch';

/**
 * Names the look it switches to (HOME-4). Both names are in the markup and CSS shows one, so the
 * prerendered page is right before React starts. Only the icon is drawn; the name is the tooltip
 * and what screen readers say.
 */
export function ThemeSwitch() {
  const capture = useCapture();
  return (
    <Button variant="icon" onClick={() => capture('theme_changed', { theme: toggleTheme() })}>
      <span title="Giao diện đêm" className={`${LOOK} flex night:hidden`}>
        <svg {...ICON} aria-hidden>
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        </svg>
        <span className="sr-only">Giao diện đêm</span>
      </span>
      <span title="Giao diện sáng" className={`${LOOK} hidden night:flex`}>
        <svg {...ICON} aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
        <span className="sr-only">Giao diện sáng</span>
      </span>
    </Button>
  );
}
