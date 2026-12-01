# 16. Agents label an intended weakening themselves

- Status: Proposed
- Date: 2026-12-01
- Amends: ADR 0012 (decision 4)

## Context

ADR 0012 made weakening a check visible: CI flags a pull request that switches a test or rule
off, or removes or changes a line of a check, and the flag passes only with the `weakens-checks`
label, "which the maintainer adds after reading the reason in the PR body".

The first PR to need the label was #107 (2026-12-01). It removed the at-a-glance list, so the
`glance` field left the content schema together with its rules (3–5 items, each item cites a
source). Nothing was left for those rules to check. The agent wrote the reason in the PR body,
and the PR then waited on the maintainer for one label. The maintainer asked agents to add the
label themselves when the weakening is intended.

What the label guards against: an agent that switches a check off to get a green gate and says
nothing. Two parts of ADR 0012 do that work, and neither is the label:

- the sensor, which names every flagged line in the CI log, so a weakening cannot pass unseen;
- the reason in the PR body, which the maintainer reads at review.

Agents never merge (`CLAUDE.md`), so every flagged PR still reaches the maintainer before
`main`. The label adds a second human step before CI turns green, which on a solo project is
a wait, not a review.

Options considered:

- **Keep the rule.** One round trip per PR that changes a check, for a decision the maintainer
  makes again at merge anyway.
- **Drop the sensor.** Loses the visibility that ADR 0012 set out to add. Rejected.
- **Let the sensor accept a reason section in the PR body instead of a label.** Removes the
  label altogether, but changes harness code, and a section can be filled in as easily as a
  label can be added. Not worth the change now; it can follow if self-labelling proves noisy.
- **The agent adds the label, with the reason, and some checks stay maintainer-only.** Chosen.

## Decision

1. **An agent may add `weakens-checks` itself** when the weakening is intended and the PR body
   names each flagged check and why it changes, before the label is added.
2. **Never to green an accident.** If the sensor flags a change the agent did not mean to make,
   the agent fixes the change, not the label.
3. **Some checks stay maintainer-only.** The agent does not label a PR that weakens:
   - the guard hook or any rule protecting `status: "published"` or the review stamp (ADR 0006);
   - a rule that keeps reader health data or contact details out of contracts and tables
     (ADR 0008);
   - the weakening sensor itself, its workflow, or the Stop hook.

   For these the agent writes the reason and asks the maintainer to add the label, as before.
4. **The sensor and CI do not change.** The flag, its log and the label stay as ADR 0012 built
   them; only who may add the label changes.
5. After this ADR is accepted, harness rule 5 in `docs/process.md` and the `CLAUDE.md` guidance
   say the same, in one docs PR.

## Consequences

- A PR that changes a check on purpose is no longer blocked on the maintainer for a label.
- The label no longer proves that a human read the reason before CI went green. That reading
  moves to merge review, so a careless review now lets a weakening through where the label
  step might have caught it.
- The agent judges "intended". It can be wrong, and nothing but the review catches that.
- GitHub's timeline shows who added each label, so self-labelled PRs can be found and counted.
- The carve-outs in item 3 are a list kept by hand. A new high-risk check is not covered until
  someone adds it here.
