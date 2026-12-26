import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';

// ADR 0018: Tailwind next to styles.css, no Preflight, only the project's colours.
const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

const build = async (candidates: string[]) => {
  const entry = resolve(here, 'app.css');
  const compiler = await compile(await readFile(entry, 'utf8'), {
    base: here,
    loadStylesheet: async (id, base) => {
      const path = id.startsWith('.') ? resolve(base, id) : require.resolve(id);
      return { path, base: dirname(path), content: await readFile(path, 'utf8') };
    },
  });
  return compiler.build(candidates);
};

describe('app.css', () => {
  it('leaves out Preflight', async () => {
    const css = await build([]);
    // Preflight's universal reset; styles.css never selects ::file-selector-button.
    expect(css).not.toContain('::file-selector-button');
    expect(css).not.toMatch(/border:\s*0 solid/);
  });

  it('maps the :root tokens and compiles no other colour', async () => {
    const css = await build(['bg-panel', 'text-muted', 'bg-red-500', 'text-white']);
    expect(css).toMatch(/\.bg-panel\s*\{\s*background-color:\s*var\(--panel\)/);
    expect(css).toMatch(/\.text-muted\s*\{\s*color:\s*var\(--muted\)/);
    expect(css).not.toContain('.bg-red-500');
    expect(css).not.toContain('.text-white');
  });

  it('keeps rounded-lg at 8 px, whatever --radius-lg is in styles.css', async () => {
    expect(await build(['rounded-lg'])).toMatch(/\.rounded-lg\s*\{\s*border-radius:\s*0\.5rem/);
  });

  it('puts styles.css below the utilities', async () => {
    const css = await build(['p-2']);
    // The order statement comes first and decides precedence, whatever order the blocks print in.
    const order = css.indexOf('@layer theme, base, components, utilities;');
    expect(order).toBeGreaterThan(-1);
    expect(order).toBeLessThan(css.indexOf('@layer theme {'));
    const components = css.indexOf('@layer components {');
    expect(components).toBeGreaterThan(-1);
    // A rule from styles.css lands inside the components layer.
    expect(css.indexOf('.wrap {', components)).toBeGreaterThan(components);
    expect(css).toMatch(/@layer utilities \{\s*\.p-2/);
  });

  it('has no class in styles.css that is also a Tailwind utility', async () => {
    // A utility of the same name would silently override the rule in styles.css.
    const styles = await readFile(resolve(here, 'styles.css'), 'utf8');
    const classes = [
      ...new Set([...styles.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((m) => m[1] ?? '')),
    ];
    const css = await build(classes);
    const start = css.indexOf('@layer utilities {');
    const utilities = start < 0 ? '' : css.slice(start, css.indexOf('\n}\n', start));
    expect(classes.filter((c) => utilities.includes(`.${c} {`))).toEqual([]);
  });
});
