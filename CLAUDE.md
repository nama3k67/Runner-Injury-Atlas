# Runner Injury Atlas — agent guide

Interactive, source-cited dictionary of running injuries (Vietnamese content) built
around real-anatomy 3D simulations. ITBS and patellofemoral pain have pages; v0.5 brings the
rest. **What to build now is in `docs/product.md`.** Read it before any product work. Solo maintainer (Nam) working
with AI agents; the process in `docs/process.md` is part of the product.

## Commands

| Command                                | What it does                                                                                                                                                                      |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                           | **The gate.** lint + docs lint + typecheck + unit/integration tests + content validation. Run before saying work is done.                                                         |
| `pnpm e2e`                             | Playwright against the real stack (API on in-process Postgres + prerendered web). Run when you touch UI, API routes or contracts. Set `CHROME_PATH` to reuse an installed Chrome. |
| `pnpm format`                          | Auto-fix lint and formatting.                                                                                                                                                     |
| `pnpm dev:web` / `pnpm dev:api:pglite` | Web on :3000, API on :3001 with in-process Postgres (no Docker).                                                                                                                  |
| `pnpm validate:content`                | Schema + cross-file rules for `content/`, prints content hashes.                                                                                                                  |
| `pnpm --filter @atlas/api db:generate` | New migration after editing `apps/api/src/db/schema.ts`.                                                                                                                          |

## Map

```
apps/web/              TanStack Start (React 19, Vite), prerendered. Routes in src/routes.
apps/api/              NestJS 12 + Drizzle + Postgres. Feedback inbox (no page posts to it now). The review workflow is being removed (ADR 0019).
packages/contracts/    zod schemas for every API request/response. Both apps import them.
packages/content-schema/  zod schemas, loader and cross-file rules for content/.
packages/sim/          Pure simulation maths (compression, gait curves, skin weights).
content/               The product's content as JSON. Source of truth, published by the maintainer.
tools/harness/         Agent guard hooks, commit-msg check (unit-tested).
tools/anatomy-pipeline/  BodyParts3D STL -> GLB + landmark metadata (Python, run by hand).
apps/web/public/legacy/v0.3/  Frozen single-file prototype. The app does not link to it; deleting it is a separate decision.
docs/product.md        What is being built now: phases, requirements with codes, approved look.
docs/design/           The look: tokens, component guide, drawings. Read before changing any UI.
docs/adr/              Why things are the way they are. Read the relevant ADR before changing a decision.
docs/lessons.md        Incidents and the rules they taught. Read before debugging a flaky or CI-only failure.
docs/deploy.md         How main reaches Pages and Render, secrets, rollback (ADR 0015).
```

## Rules that are enforced (hooks/CI will stop you)

- **Never publish content.** `status: "published"` in `content/injuries/*/injury.json` is the
  maintainer's, and `review` stays `null`: the site never claims a professional review
  (ADR 0019). The PreToolUse hook blocks both.
- **Never edit** `apps/web/public/legacy/`, committed migrations in `apps/api/drizzle/`,
  `pnpm-lock.yaml`, or any `.env` file. Use the proper command instead.
- Every medical claim in `content/` cites a source as `[^rN]` that exists in
  `content/sources.json`. Unknown sources fail `pnpm check`.
- Commits follow Conventional Commits (`feat|fix|docs|content|refactor|test|chore|ci|build|perf`).

## Rules that rely on you

Area rules load by path: `.claude/rules/api.md` (API, contracts, NestJS DI),
`.claude/rules/content.md`, `.claude/rules/e2e-3d.md` (browser tests around the 3D scene),
`.claude/rules/web.md` (Tailwind next to `styles.css`).
These apply everywhere:

- **Content honesty.** Do not invent medical facts, numbers, or citations. If a source is
  needed and you cannot verify it, leave a `TODO(source)` in the PR description, not in content.
  Simulation numbers are qualitative illustrations; never present them as measurements.
- **Privacy (ADR 0008, 0023).** No reader accounts, no contact fields, no health data about readers in
  any API contract or table. Two exceptions, on the terms of ADR 0023: the maintainer's own account,
  and comments under a nickname. If a feature seems to need more, stop and ask.
- **Pure logic goes in packages** with tests; React components and Nest controllers stay thin.
- TypeScript is strict with `noUncheckedIndexedAccess`. No `any`, no non-null `!`; narrow instead.
- UI copy and content are Vietnamese; code, comments, docs, commits, issues and PRs are English.
- One slice per PR: something the maintainer can try. An ADR (`/adr`) only for a choice that is hard to
  undo; any other choice is one line in the PR.
- **Dependent PRs are stacked**: with `gh stack` when `gh stack --version` works, by hand
  otherwise (ADR 0013, steps in `docs/process.md`). Stack only when the change needs an
  unmerged branch; otherwise branch from `main`. Never merge.

## Workflow for any change

`docs/process.md`, "How one piece of work moves" (ADR 0024). In short:

1. **Agree, by talking.** A new feature is discussed with the maintainer in the session, with the
   design shown there. Write the issue only after the OK: goal, design, scope, and a checklist of "do
   this → see that". An issue labelled `draft` has not been discussed yet. Small work (wording, a
   colour, a bug with one clear fix) skips this step.
2. **Build without stopping.** Failing test, then code, then `pnpm check`, and `pnpm e2e` if UI, API or
   contracts changed. Never weaken a test or a rule to get green. Where something is unclear, take
   the simplest option and write one line about it in the PR. Ask only if it costs money, cannot be
   undone, changes what was agreed, stores more about readers, or makes an unsourced medical claim.
3. **Hand over.** One PR per slice, `Closes #N`. It opens with "Summary" in plain English: what is
   new, the design, the preview link, the checklist, what the maintainer must decide. CI checks it.

Slash commands: `/feature`, `/verify`, `/adr`. Skill: `/add-injury` (with reference files).
Subagents: `evidence-scout` (drafts evidence notes), `content-auditor` (audits content).

## Known gaps (do not paper over them)

Open work is in GitHub issues, one milestone per phase: `gh issue list --milestone "v0.5 content"`.
`docs/backlog.md` is the roadmap. The gaps that change how you work:

- No evidence note is checked by the maintainer yet, so no page can be published (ADR 0019).

Edit this list only when a gap appears or disappears, not on every PR.
