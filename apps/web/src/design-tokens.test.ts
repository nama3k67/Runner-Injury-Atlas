import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// docs/design/tokens.json is the source of values: a colour or size changed only in the app, or
// only in the design, fails here (docs/design/README.md, "Keeping both sides the same").
const here = dirname(fileURLToPath(import.meta.url));

type Value = string | { light: string; dark: string };
interface Token {
  name: string;
  value: Value;
}
interface Tokens {
  color: { tokens: Token[] };
  spacing: { tokens: Token[] };
  radius: { tokens: Token[] };
  shadow: { tokens: Token[] };
  layout: { tokens: Token[] };
}

/** The custom properties declared in the first block that opens with `selector {`. */
const declared = (css: string, selector: string): Map<string, string> => {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no block ${selector}`);
  const body = css.slice(start, css.indexOf('}', start));
  return new Map(
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2] ?? '']),
  );
};

describe('design tokens', async () => {
  const css = await readFile(resolve(here, 'styles.css'), 'utf8');
  const appCss = await readFile(resolve(here, 'app.css'), 'utf8');
  const design = JSON.parse(
    await readFile(resolve(here, '../../../docs/design/tokens.json'), 'utf8'),
  ) as Tokens;
  // The drawing colours of the home page come with the home page (#189).
  const colours = design.color.tokens.filter((t) => !t.name.startsWith('scene-'));
  const { spacing, radius, shadow, layout } = design;
  const tokens = [colours, spacing.tokens, radius.tokens, shadow.tokens, layout.tokens].flat();

  const shared = declared(css, ':root');
  const looks = {
    light: declared(css, ':root[data-theme="light"]'),
    dark: declared(css, ':root,\n.stage'),
  };

  for (const look of ['light', 'dark'] as const) {
    it.each(tokens)(`${look}: --$name has the design's value`, ({ name, value }) => {
      const want = typeof value === 'string' ? value : value[look];
      expect(looks[look].get(name) ?? shared.get(name)).toBe(want);
    });
  }

  it('declares no colour the design does not have', () => {
    const known = new Set(tokens.map((t) => t.name));
    const own = [...looks.light.keys(), ...looks.dark.keys()];
    expect(own.filter((name) => !known.has(name))).toEqual([]);
  });

  it.each(colours)('--$name is a Tailwind colour', ({ name }) => {
    expect(appCss).toContain(`--color-${name}: var(--${name});`);
  });
});
