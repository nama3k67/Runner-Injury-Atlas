import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// WCAG 2.1 AA for every text token on every surface it is used on, in both themes and in the
// light theme's navy header and stage (#178).
const here = dirname(fileURLToPath(import.meta.url));

/** The custom properties declared in the first block that opens with `selector {`. */
const tokens = (css: string, selector: string): Record<string, string> => {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no block ${selector}`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]),
  );
};

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};

// Text token -> the surfaces it sits on.
const SURFACES = ['bg', 'bg2', 'panel', 'panel2'];
const PAIRS: [string, string[]][] = [
  ['text', SURFACES],
  ['text2', ['panel', 'panel2']],
  ['muted', SURFACES],
  ['dim', SURFACES],
  ['accent', SURFACES],
  ['warn', ['bg', 'panel', 'warn-soft']],
  ['ok', ['bg', 'panel', 'ok-soft', 'good-soft']],
  ['danger', ['panel']],
  ['bad', ['bg', 'panel', 'bad-soft']],
  ['on-accent', ['accent']],
];

describe('theme tokens', async () => {
  const css = await readFile(resolve(here, 'styles.css'), 'utf8');
  const themes = {
    dark: tokens(css, ':root,\n.stage'),
    light: tokens(css, ':root[data-theme="light"]'),
    navy: tokens(css, ':root[data-theme="light"] .top,\n:root[data-theme="light"] .stage'),
  };

  it('declares the same colour tokens in every set', () => {
    const names = Object.keys(themes.dark).sort();
    expect(Object.keys(themes.light).sort()).toEqual(names);
    expect(Object.keys(themes.navy).sort()).toEqual(names);
  });

  for (const [name, t] of Object.entries(themes)) {
    for (const [fg, surfaces] of PAIRS) {
      for (const bg of surfaces) {
        it(`${name}: --${fg} on --${bg} reaches 4.5:1`, () => {
          const a = t[fg];
          const b = t[bg];
          if (!a || !b) throw new Error(`missing --${a ? bg : fg}`);
          expect(contrast(a, b)).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  }
});
