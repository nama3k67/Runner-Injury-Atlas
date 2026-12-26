# 19. The maintainer publishes; no clinical review gate

- Status: Accepted (supersedes ADR 0006 in part, amends ADR 0005 and ADR 0017)
- Date: 2026-12-26

## Context

ADR 0006 lets a page be published only after a clinician approves its exact content hash. Six
weeks later there is no clinician (#32), and the maintainer has decided not to look for one:
the site is a runner sharing what he learned, not a medical service. The gate has costs today:

- Both pages say "Bản nháp" to every reader, with no way for that to change.
- A reviewer UI, reviewer login and an approval check in CI (#29, #30, #31) are planned for a
  person who does not exist.
- Every agent that reads this repository plans around the gate instead of around v0.5.

The risk ADR 0006 named is still real: AI drafts most of the text, and a wrong sentence about
when to see a doctor or how to load a painful knee can hurt someone. Dropping the clinician
must not drop the check on those sentences.

ADR 0017 also asks the maintainer to check the evidence note of every source a published page
cites. None of the 20 notes is checked yet. Applied to all sources, that rule would become the
next gate nobody passes.

Options considered:

- **Keep the gate and wait.** Nothing is ever published. Rejected.
- **Drop every check and publish on merge.** Fast, and nobody reads the sources behind the red
  flags. Rejected.
- **The maintainer publishes, and checks the sources where a mistake can cause harm.** Chosen.

## Decision

1. **The maintainer publishes a page.** `status: "published"` needs no review stamp. It means
   the maintainer has read the page and checked the sources in item 2. An agent still cannot
   set it; the guard hook does not change.
2. **Safety-critical claims cite checked sources only.** These are the red flags and the advice
   on when to see someone (`symptoms.redFlags`, `symptoms.seeExpert`) and everything in
   `rehab.json`. On a published page, one of these citing a source without a checked evidence
   note is an error. Elsewhere it is a warning. This narrows ADR 0017, decision 7.
3. **The site never claims a professional review.** `review` stays `null`, and the validator
   rejects anything else. No page shows "Bản nháp" or "đã duyệt". Every page says that the
   text is compiled from research, is for reference, and is written by a self-taught runner.
4. **What stays from ADR 0006:** content as JSON in git, every claim cites a source that exists,
   and only a human publishes.
5. **The review workflow is removed in steps.** The badge goes with the new page template
   (v0.5 content). The `reviews` table and endpoints go with the comments work (v0.5 comments),
   after checking that the table holds nothing worth keeping. Nothing new is built on them.

## Consequences

- ITBS needs 6 checked sources to be published and patellofemoral pain needs 10; they share
  2, so 14 in all. The maintainer can do that without waiting for anyone.
- No professional has read the content. The page says who wrote it, and the assistant and the
  red flags send readers to a doctor. A mistake in a mechanism or a myth can still slip through
  with only an agent's audit behind it.
- A draft page stays reachable, as both are today. The status records the maintainer's check;
  readers do not see it.
- Issues #30, #31 and #32 can be closed. #29 becomes the admin login of v0.5 comments.
- A clinician who offers to help later is welcome as a reader. Showing their approval on the
  site would need a new ADR.
