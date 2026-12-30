# The parts of an injury page

One folder per injury, `content/injuries/<slug>/`. ITBS (`content/injuries/itbs/`) is the
worked example; the schema of each file is in `packages/content-schema/src/schemas.ts`.

| File              | Holds                                                                                                                                                                                      | What the reader gets                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| `injury.json`     | slug, title (`plain`: where it hurts; `vi`: medical name with its abbreviation; `en`), `regions` (fixed list), summary with its sources, anatomy model, structures, featured terms, status | The page header and the answer in two sentences |
| `sections.json`   | mechanism (with the evidence and, when there is one, the hypothesis it replaced), causes, symptoms (typical, red flags, when to see someone, differential), clinical tests                 | The long-form page, collapsed by default        |
| `simulation.json` | the `model` name, its parameters, gait curves per run mode with explanations, insight text per knee-angle band                                                                             | The 3D scene and its panel                      |
| `tour.json`       | at most seven steps, each with lines to read aloud and scene actions; rules in `style-vi.md`                                                                                               | The guided tour and its narration               |
| `rehab.json`      | the pain rule with its source, phases with goal, do, avoid and a gate to the next phase                                                                                                    | The rehab plan                                  |
| `myths.json`      | myth and fact pairs; every fact cites                                                                                                                                                      | The myths section                               |

A short page has only `injury.json` and `sections.json`, both smaller: see `short-page.md`. It may
also have `simulation.json`, and with it `tour.json` (ADR 0021). A `tour.json` without a
`simulation.json` fails `pnpm check`.

Terms live in `content/terms/<id>.json` and are shared between injuries. Add this injury to
an existing term's `injuries` with its role before creating a new term for the same
structure.

Order of drafting that works: summary and mechanism first (they decide what the simulation
must show), then symptoms and red flags, rehab, myths, and the tour last, because it retells
the page.
