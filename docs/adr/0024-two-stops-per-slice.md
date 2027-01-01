# 24. The maintainer stops twice per slice

- Status: Accepted (amends ADR 0007, ADR 0010 and ADR 0013)
- Date: 2027-01-01

## Context

Building is fast: 146 PRs in six weeks. Deciding is slow. One feature could stop for the maintainer at
the issue's `draft` label, an ADR, the plan and each of several PRs, and a PR description reached
21,000 characters. After 30 December readers got nothing new for two days.

Rejected:

- **Only asking agents to be brief.** It lasts one session.
- **Letting agents merge.** Faster, but nobody would have tried the result.

## Decision

1. Work is cut into slices: one thing the maintainer can open and try.
2. The maintainer stops twice: to agree on goal, design, scope and test checklist by talking in the
   session, and to try the preview and merge. The issue is written after that talk.
   Small work, such as wording or a bug with one clear fix, skips the first stop.
3. In between the agent decides, and notes each choice in one line. `docs/process.md` lists the few
   reasons to ask.
4. `draft` marks an issue nobody has talked through yet.
5. An ADR is for a choice that is hard to undo, in at most 300 words. Merging accepts it.
6. A feature with a screen has an approved picture before it is built.
7. Every PR opens with a short summary and the same checklist. CI fails without them.

The checks, guard hooks, medical content rules and "agents never merge" do not change.

## Consequences

- Fewer stops, and each ends in something to see.
- The maintainer no longer reads every line, so a mistake the tests miss can reach `main`. Trying the
  slice and rolling back (ADR 0015) are the answer to that.
- Some choices will be changed later.
