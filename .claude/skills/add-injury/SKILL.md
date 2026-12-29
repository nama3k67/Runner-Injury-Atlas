---

name: add-injury
description: Scaffold a new injury as data, following the six-step content process
argument-hint: <slug> <Vietnamese name>
---

Add the injury: $ARGUMENTS

Read the reference files when the step names them; they are not needed before.

**No simulation planned?** Then it is a short page: skip steps 1 and 4, and in step 3 follow
`references/short-page.md` instead of `page-anatomy.md`. Its check table goes in the PR.

**Several pages in one round?** Sources come first, in a PR of their own (ADR 0017), so the
pages can be written at the same time instead of stacked:

- That PR does step 2 for every page of the round: the sources and their draft evidence notes,
  nothing else. Until a page cites them, `pnpm validate:content` warns "is never cited"; that is
  expected.
- Once it is merged, each page branches from `main`, skips step 2 and gets its own PR.
- A page that needs one more source later adds it in its own PR, with the next id that is free on
  `main` and in the open PRs. If another PR merges that id first, merge `main` and renumber yours:
  the entry, the evidence note (file name and `source`) and every `[^rN]` in the page.

A single page does all the steps in one PR.

1. **Scope.** Propose the main simulation (what the reader should understand by moving one
   control), its model name, and the structures it needs. Check them against the anatomy
   (`tools/anatomy-pipeline/process.py` and BodyParts3D); a structure the dataset lacks is a
   labelled synthetic shape (ADR 0003). Stop for confirmation.
2. **Sources.** Choose sources by `references/evidence-order.md`. Add them to
   `content/sources.json` with the next free ids. Then run the `evidence-scout` subagent on
   them, so each source has a draft note. The maintainer checks the notes behind the red
   flags and the rehab before publishing (ADR 0019).
3. **Draft.** Create `content/injuries/<slug>/` as `references/page-anatomy.md` describes,
   with ITBS as the example. `injury.json` lists `regions` from the fixed list in the content
   schema, the main one first: the home page lists the injury under it. `simulation.json` names
   its `model` (ADR 0017). Write by `references/style-vi.md`. Red flags and rehab follow
   `references/templates.md`. Every claim cites `[^rN]`, and only what that source's note
   lists under `supports`. Status "draft", review null.
4. **Simulate.** If the scene needs code beyond data (a new model, rig or structure), list it
   as separate issues; do not mix it into the content PR.
5. **Validate.** `pnpm check`, then run the `content-auditor` subagent and address findings.
   `pnpm validate:content` lists the cited sources whose notes are not checked yet; put that
   list in the PR for the maintainer.
6. **Hand over.** List the sources the maintainer must check before publishing: those behind
   the red flags, `seeExpert` and the rehab. Then stop.

You never set status "published", never write anything but `null` in `review`, and never mark an
evidence note checked. The first and the last are the maintainer's (ADR 0019).
