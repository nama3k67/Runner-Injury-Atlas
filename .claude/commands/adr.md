---

description: Record a choice that is hard to undo
argument-hint: <decision to record>
---

Write an ADR for: $ARGUMENTS

- First check that it needs one: hosting, money, the data we store, a new service. Any other choice is
  one line in the PR, so say so and stop.
- Read docs/adr/README.md and any ADR this one would affect or supersede.
- Next free number, file docs/adr/NNNN-kebab-title.md, with Context, Decision, Consequences. At most
  300 words. Name what was rejected in one line each, and the costs as plainly as the benefits.
- It goes in the PR of the slice that needs it, with status "Accepted": only the maintainer merges,
  and merging accepts it. "Tóm tắt" says under "Cần bạn quyết" what merging agrees to.
- Add the row to docs/adr/README.md.
