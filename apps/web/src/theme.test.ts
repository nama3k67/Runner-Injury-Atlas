import { describe, expect, it } from 'vitest';
import { parseChoice, resolveTheme, THEME_KEY, themeScript } from './theme';

describe('theme choice (#178)', () => {
  it('reads only light or dark from storage; anything else follows the system', () => {
    expect(parseChoice('light')).toBe('light');
    expect(parseChoice('dark')).toBe('dark');
    expect(parseChoice(null)).toBe('system');
    expect(parseChoice('blue')).toBe('system');
  });

  it('resolves the system choice from the reader’s colour scheme', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('themeScript, run in <head> before first paint', () => {
  const run = (stored: string | null, prefersDark: boolean, storageThrows = false) => {
    const root = { dataset: {} as Record<string, string>, style: { colorScheme: '' } };
    const window = {
      localStorage: {
        getItem: (key: string) => {
          if (storageThrows) throw new Error('blocked');
          return key === THEME_KEY ? stored : null;
        },
      },
      matchMedia: (q: string) => ({ matches: q === '(prefers-color-scheme: dark)' && prefersDark }),
      document: { documentElement: root },
    };
    new Function('window', 'localStorage', 'matchMedia', 'document', themeScript)(
      window,
      window.localStorage,
      window.matchMedia,
      window.document,
    );
    return root;
  };

  it('follows the system on a first visit', () => {
    expect(run(null, false).dataset.theme).toBe('light');
    expect(run(null, true).dataset.theme).toBe('dark');
  });

  it('applies a stored choice over the system', () => {
    expect(run('dark', false).dataset.theme).toBe('dark');
    expect(run('light', true).dataset.theme).toBe('light');
  });

  it('still follows the system when storage is blocked', () => {
    expect(run('dark', false, true).dataset.theme).toBe('light');
  });

  it('sets color-scheme so native controls match', () => {
    expect(run('light', true).style.colorScheme).toBe('light');
  });
});
