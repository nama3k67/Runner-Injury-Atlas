---

paths:

- "apps/web/src/**"

---

# Web styling (ADR 0018)

- **Values come from `docs/design/tokens.json`**, usage from `docs/design/guide.md`. Do not pick a
  colour, size or radius that is not there, and never read one off a picture.

- **Utilities for new and edited markup.** Tailwind v4 sits next to `apps/web/src/styles.css`.
  Leave untouched markup as it is. When a component moves to utilities, delete its rules from
  `styles.css` in the same PR.
- **Precedence:** `styles.css` (layer `components`) < utilities < inline `style={{…}}`. A utility
  always beats a `styles.css` rule, whatever the specificity.
- **No Preflight.** `styles.css` is the base. Do not import `tailwindcss` or
  `tailwindcss/preflight.css`; `apps/web/src/app.css` imports only the theme and utilities.
- **Colours come from the theme only.** `app.css` maps the `:root` tokens (`bg-panel`,
  `text-muted`, `border-line`…). Tailwind's palette is cleared, and arbitrary colours
  (`bg-[#123456]`) are not allowed: add a named token instead.
- `text-sm` and the other type sizes set a line-height too; use `text-[14px]` to keep the
  inherited one.
- A class in `styles.css` must not share its name with a Tailwind utility (the utility would win
  silently). `apps/web/src/app-css.test.ts` checks this.
