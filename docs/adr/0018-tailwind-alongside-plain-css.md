# 18. Tailwind CSS v4 alongside the existing stylesheet

- Status: Accepted
- Date: 2026-12-05

## Context

All web styling lives in one hand-written file, `apps/web/src/styles.css` (about 1,170 lines,
loaded from `__root.tsx`). Design tokens are already CSS variables on `:root` (`--bg`, `--panel`,
`--line`, `--text`, `--muted`, `--accent`, `--warn`, …). The 3D scene is drawn by three.js and
is not styled by CSS. A dozen components also set inline `style={{…}}`, some of them CSS
variables that `styles.css` reads.

The maintainer sometimes edits the UI by hand and writes Tailwind fluently. Moving between a
component and a 1,170-line stylesheet to change a gap or a colour is the friction. Agents can
write either way. The maintainer's speed is what this decision is about.

Constraints:

- Layout has been tuned to the pixel (for example, the settings button made as tall as the tour
  button). A change of styling tool must not move anything a reader can see.
- Some Playwright tests find elements by their existing class names.
- PRs stay small (ADR 0013). A rewrite of every component in one PR breaks that.
- The stack is very recent (Vite 8, Biome 2.6, ADR 0002).

Options considered:

- **Keep plain CSS.** No new dependency, but the friction stays. Rejected.
- **Split `styles.css` per area, or move to CSS Modules.** Vite supports both without a
  dependency, and they make the file easier to find your way around in. They do not let the
  maintainer write styles the way they know. Rejected as the answer to this problem; still fine
  for tidying the old CSS later.
- **Migrate everything to Tailwind at once.** A large diff with no visible gain, high risk of
  layout drift, and it breaks the small-PR rule. Rejected.
- **Tailwind with its default base reset (Preflight).** Preflight resets margins, headings,
  lists and buttons, so the existing CSS would render differently on day one. Rejected.
- **Tailwind v4 next to the existing CSS, without Preflight, on the existing tokens.** Chosen.

## Decision

1. **Tailwind CSS v4 through its Vite plugin**, in `apps/web` only.
2. **No Preflight.** The CSS entry imports only Tailwind's theme and utilities layers. The
   existing `body`, `*` and element rules stay the base.
3. **The existing stylesheet goes in a lower layer.** A new CSS entry imports `styles.css` into
   `@layer components`, below `utilities`. `styles.css` itself is not reindented or rewritten.
   Without this, plain (unlayered) rules would beat every utility, and a class such as `p-2` on an
   element that already has a padding rule would do nothing.
4. **One set of tokens.** `@theme inline` maps the `:root` variables to Tailwind names
   (`--color-panel: var(--panel)`, `--font-mono: var(--mono)`, …), so `bg-panel` and
   `text-muted` use the same values as the old CSS. Tailwind's default colour palette is
   cleared (`--color-*: initial`), so off-palette colours do not compile. Spacing, type scale
   and breakpoints keep Tailwind's defaults.
5. **New and edited markup uses utilities; untouched markup stays as it is.** A rule moves out
   of `styles.css` only when the component it styles is being changed anyway, and then it is
   deleted from `styles.css` in the same PR. There is no migration project.
6. **Biome parses Tailwind directives** (`css.parser.tailwindDirectives: true`). Class sorting
   and other formatting choices are not part of this decision.
7. **Class names that tests use stay** until the test moves to a role or text locator.

## Consequences

- The maintainer can change the UI in the component file, in the way they already know.
- For as long as the migration lasts, which may be for good, the UI has two styling systems.
  To know why an element looks the way it does, check its classes and `styles.css`.
- Order to remember: utilities beat `styles.css` because of the layer, but inline `style={{…}}`
  beats both. This goes in the web area rules for agents.
- One more dependency and build plugin. Whether `@tailwindcss/vite` supports Vite 8 has not been
  checked yet. The first PR settles it, and if it cannot, this ADR goes back to Proposed.
- Markup gets longer class lists. The tokens stay in one place, on `:root`.
- The first PR adds only the setup and converts one small component. `pnpm e2e` and before/after
  screenshots on desktop and phone must show no visible change.
- Reverting is cheap while few components use utilities. It gets more expensive with each one.
