# 21. Simulation models that the knee does not drive

- Status: Accepted (amends ADR 0017, decisions 2 and 3)
- Date: 2026-12-29
- Issue: #248

## Context

ADR 0017 gave every simulation the shared fields `model`, `note`, `sources`, `gait` and the
insight `bands`. `gait` is a curve of the knee angle through a stride, and the bands are ranges of
the knee angle. Both models so far, ITBS and patellofemoral pain, are about the knee.

The Achilles simulation (#248) is the third model. It shows one foot contact, from landing to
leaving the ground. The reader chooses walking, running slowly or running fast, and moves through
the contact. It has no knee slider and no knee chart. Its page is also a short page (INJ-7): four
text parts, with no `rehab.json` and no `myths.json`. Today a page with a simulation must have
both.

ADR 0017 expected this: "The registry is designed from two examples. A third model may still
change the interface." The interface may change under ADR 0017; the shared fields and the two
page shapes are what this ADR decides.

Options considered:

- **Fill `gait` and the bands with the foot angle.** The schema would pass, but the fields would
  say knee and mean foot, a contact does not loop as a stride must, and walking is not a run
  mode. Rejected.
- **Make `gait` and the bands optional for every model.** An ITBS file without them would then
  pass validation and break its page. Rejected.
- **Write `rehab.json` and `myths.json` for Achilles**, so that it becomes a full page. That is new
  medical content nobody asked for, only to satisfy a schema. Rejected.
- **Two kinds of driver, and a short page that may carry a simulation.** Chosen.

## Decision

1. **Every model shares only `model`, `note` and `sources`.** `gait` and the insight bands belong
   to the models driven by the knee, `itb-compression` and `pf-compression`, where `gait` stays
   required.
2. **A model says what drives it: the knee, or the moment in a foot contact.** The panel, the
   chart, the camera buttons and the store follow the driver. As in ADR 0017, no component
   branches on an injury slug.
3. **A model names the anatomy file it loads.** A page downloads only its own model's file.
4. **A short page may have a simulation, and a simulation on a short page may have a narration.**
   The four text parts and their rules do not change. A full page still needs all six files.
5. **A narration can point at a part of the model that has no dictionary term.** Each model lists
   its parts, and validation rejects a name that is neither a term nor a part. Clicking a part
   without a term opens nothing.

## Consequences

- ITBS and patellofemoral pain keep their content files, and look and behave as before.
- The Achilles page needs no rehab or myth content, and no dictionary terms, to get its
  simulation. A reader cannot click the tendon to read about it until someone writes the term.
- There are now two code paths, one per driver, in the panel and the store. Another injury with
  a foot contact (plantar heel pain, bone stress injury) can use the second. A third kind of driver
  would need a new decision.
- Validation has one more page shape to cover: short, short with a simulation, and full.
- INJ-7 in `docs/product.md` says that a short page is one without a simulation. It changes in the
  PR that puts the simulation on the page (#253).
