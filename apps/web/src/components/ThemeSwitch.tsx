import { useEffect, useState } from 'react';
import { useCapture } from '../analytics';
import {
  applyTheme,
  onSystemChange,
  readChoice,
  resolveTheme,
  saveChoice,
  systemDark,
  type ThemeChoice,
} from '../theme';
import { Popover } from './Popover';

const CHOICES: readonly { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Hệ thống' },
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
];

/** Light, dark or the system's, in the header (#178). The inline script in <head> applies the
 * stored choice before first paint; this reads it after hydration, so the prerendered markup
 * and the first client render agree. */
export function ThemeSwitch() {
  const [choice, setChoice] = useState<ThemeChoice | null>(null);
  const capture = useCapture();

  useEffect(() => setChoice(readChoice()), []);

  useEffect(() => {
    if (!choice) return;
    applyTheme(resolveTheme(choice, systemDark()));
    if (choice !== 'system') return;
    return onSystemChange((dark) => applyTheme(resolveTheme('system', dark)));
  }, [choice]);

  return (
    <Popover className="theme" label={<ThemeIcon />} title="Giao diện">
      <fieldset className="theme-choices">
        <legend>Giao diện</legend>
        {CHOICES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className="btn"
            aria-pressed={choice === value}
            onClick={() => {
              saveChoice(value);
              capture('theme_changed', { theme: value });
              setChoice(value);
            }}
          >
            {label}
          </button>
        ))}
      </fieldset>
    </Popover>
  );
}

/** A half-filled circle: drawn, so it does not depend on the font. */
function ThemeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" />
    </svg>
  );
}
