import { describe, expect, it } from 'vitest';
import { THEME_KEY, themeScript } from './theme';

describe('themeScript, run in <head> before first paint (HOME-4)', () => {
  /** The page is prerendered light; returns the look after the script. */
  const run = (getItem: (key: string) => string | null) => {
    const root = { dataset: { theme: 'light' } };
    new Function('localStorage', 'document', themeScript)({ getItem }, { documentElement: root });
    return root.dataset.theme;
  };
  const stored = (value: string | null) =>
    run((key) => {
      expect(key).toBe(THEME_KEY);
      return value;
    });

  it('stays light until the reader chose night', () => {
    // Nothing stored is also what "Hệ thống" left behind (#219).
    expect(stored(null)).toBe('light');
    expect(stored('light')).toBe('light');
    expect(stored('system')).toBe('light');
    expect(stored('dark')).toBe('dark');
  });

  it('stays light when storage is blocked', () => {
    expect(
      run(() => {
        throw new Error('blocked');
      }),
    ).toBe('light');
  });
});
