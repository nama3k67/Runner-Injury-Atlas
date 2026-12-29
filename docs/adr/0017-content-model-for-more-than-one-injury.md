# 17. A content model for more than one injury

- Status: Accepted, amended by ADR 0019 (which claims need a checked source),
  ADR 0020 (the list of regions) and ADR 0021 (the fields models share, and what drives them)
- Date: 2026-12-02

## Context

The second injury is next: patellofemoral pain (PFPS), already in Phase 3 of `docs/backlog.md`.
Most of the stack already handles more than one injury. The web route is `$injury`, the API
tables `feedback` and `reviews` key every row by `injurySlug`, terms list the injuries they
belong to, and `content/sources.json` is shared.

Four parts are still ITBS-shaped:

- **`simulation.json`.** Its schema fixes one model: an impingement zone, a compression curve
  driven by knee angle and hip drop, and insight text for hip drop. PFPS needs a different
  model, patellofemoral compression as the knee bends, with different controls.
- **The scene and the sim package.** `apps/web/src/scene/itbsRig.ts` uses the ITB functions in
  `packages/sim` (`itbHeat`, `fibreTension`, `fatPadPlacement`), and `Simulation.tsx`,
  `AnatomyScene.tsx`, `GaitChart.tsx` and `simStore.ts` read the ITBS fields (impingement zone,
  hip drop) directly. The anatomy GLB has
  the patella, rectus femoris and vastus lateralis, but no vastus medialis, patellar tendon or
  quadriceps tendon, and the patella does not move against the femur.
- **`region`.** A free string (`"knee-lateral"`). Nothing can list injuries by where they hurt.
- **Who writes content.** `/add-injury` is a six-step prompt. Every step, from finding sources
  to drafting each file, runs in one session, which fills its context with papers. Evidence
  notes exist (4 of 19 sources, none checked yet), but nothing ties a claim to a checked note.

Options considered:

- **Move content into Postgres** so that pages, sections and claims are rows. It loses what
  ADR 0006 chose files for: a diff per change, a content hash for each review, and content an
  agent can grep. Nothing in the second injury needs a query. Rejected.
- **Copy the ITBS files and branch on the slug** (`if (slug === 'itbs')`). Fast for PFPS; every
  later injury adds another branch through the panel, the scene and the store. Rejected.
- **One general simulation schema** that fits every injury. Too early to know what it is with
  one example. Rejected.
- **A simulation model per injury, selected by name, behind one interface.** Chosen.

## Decision

1. **Content stays as files in git, and the database does not change.** `feedback` and
   `reviews` already work for any slug. Anything that needs an index across injuries (a list
   by region, search) is generated at build time from `content/`.
2. **`simulation.json` names its model.** The schema becomes a union on a `model` field. The
   fields every model shares are `model`, `note`, `sources`, `gait` and the insight `bands`;
   the rest belongs to one model. ITBS becomes `"model": "itb-compression"` with its current
   fields. PFPS adds `"pf-compression"`, with its fields settled in its own issue.
3. **Each model brings three parts, registered once.** A pure function in `packages/sim`, a rig
   in `apps/web/src/scene/<model>Rig.ts`, and the controls it shows. The web app looks the
   model up in one registry. The panel, the gait chart and the store read the shared fields and
   ask the model for the rest. No component branches on an injury slug. ITBS moves behind the
   registry first, with no visible change.
4. **`region` becomes `regions`, a list from a fixed set:** `knee-anterior`, `knee-medial`,
   `knee-lateral`, `knee-posterior`, `hip`, `lower-leg`, `ankle`, `foot`. An injury lists every
   region where it is commonly felt. Finding an injury by where it hurts is a separate product
   decision, with its own ADR on wording and safety; this one only records the data.
5. **New structures come through the anatomy pipeline, or follow ADR 0003.** PFPS needs vastus
   medialis, the patellar tendon and the quadriceps tendon, and a patella that tracks the femoral
   groove as the knee bends. Vastus medialis and intermedius come from BodyParts3D through
   `tools/anatomy-pipeline/`. BodyParts3D has no patellar tendon and no quadriceps tendon
   (checked 2026-12-02, #120), so these are synthetic shapes placed from landmarks and labelled
   as illustrations, as ADR 0003 does for the fat pad.
6. **Content work has three roles:**
   - **Evidence scout**, a new subagent with web search, web fetch and write access to
     `content/evidence/` only. It reads a source and drafts its evidence note, always with
     `"checked": false`.
   - **Author**: `/add-injury` becomes a skill with reference files. These cover the parts of
     an injury page with ITBS as the example, Vietnamese style (answer first; "is associated
     with" versus "causes"), the order of evidence (consensus and systematic reviews before
     trials, trials before case series), and templates for red flags and criteria-based rehab.
   - **Auditor**: `content-auditor`, unchanged, independent of the author.
7. **A published claim cites only checked sources.** `pnpm validate:content` warns about every
   claim that cites a source with no checked evidence note. For an injury with
   `status: "published"`, the warning is an error. Drafting is never blocked. The maintainer's
   review moves from every sentence to every source.

## Consequences

- The second injury costs a schema change, a refactor of ITBS behind the registry, and
  pipeline work before any PFPS content exists. The third injury should cost content and one
  model.
- The ITBS content hash changes when `model` and `regions` are added. Nothing has been
  reviewed yet (#32), so no review is lost.
- The registry is designed from two examples. A third model may still change the interface.
- An injury whose main structure is missing from BodyParts3D (patellar tendinopathy, plantar
  fasciitis) would rest on a synthetic shape. Each such injury decides in its own issue whether
  that is good enough.
- The scout's notes only become useful once the maintainer checks them. 15 of 19 sources have
  no note yet, so the warnings in decision 7 start noisy.
- The skill's reference files are new docs for `pnpm lint:docs` to keep honest. The scout is
  one more agent definition that the Stop hook and the guard hook already cover.
