# Design system

The exact look of the site: read this before writing or changing any UI. The pictures in
`docs/images/v0.5/` show how the parts sit together; the values come from here.

| File             | What it holds                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `tokens.json`    | Every colour in both looks, type size, space, radius and shadow, each with where to use it. **The source of values**             |
| `guide.md`       | How to use them: principles, wording, layout, and one section per component (in Vietnamese)                                      |
| `components.css` | A reference stylesheet for the 21 components, built only from tokens                                                             |
| `preview.html`   | All components on one page. Open it in a browser; the button switches the look                                                   |
| `tokens.css`     | `tokens.json` as CSS variables, for the preview                                                                                  |
| `assets/`        | The site icon, the legs, the goat, the region circles, and the still pictures of the 3D stage. Use the files, do not redraw them |

## How it reaches the app

- Token names follow `apps/web/src/styles.css`. A colour token is the CSS variable of the same
  name there, and a Tailwind colour through `apps/web/src/app.css`.
- Every colour except the `scene-` ones is a Tailwind v4 colour; its name is in the token's usage
  note. In markup write the token (`bg-panel`), not the colour (`bg-white`): the token is what
  switches between the light and the night look.
- Two layers. Basic parts (Button, ToggleGroup, Input, Slider, Card, Accordion, Dialog, Table) are shared
  components, built once and first. Atlas parts are put together from them; the guide says which.
- Words in backticks under Button, ToggleGroup and Input (`variant`, `size`, `loading`, `error`)
  are the React prop names. Do not add a variant or a state no screen uses.
- `components.css` is a reference. The app writes its own markup (ADR 0018); it copies the
  measurements, not the `at-` class names.
- Fonts come from `@fontsource`, as today. `@fontsource/baloo-2` is new, for night headings.

## Keeping both sides the same

The same system is an artifact in Claude, "Atlas Chấn thương Runner", where design is discussed.

1. A design change is decided there and arrives here as a change to `tokens.json` and the guide.
2. The app follows in the same PR or the next one.
3. Never change a colour or a size only in the app. If the design does not work in code, say so
   in the PR and ask for the token to change.

`apps/web/src/design-tokens.test.ts` compares `styles.css` with `tokens.json` and fails when they
differ. The `scene-` colours are left out until the home page uses them.
