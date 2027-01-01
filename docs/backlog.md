# Roadmap

What each phase is for. The requirements are in `docs/product.md`; open work is in GitHub
issues, one milestone per phase (ADR 0010).

| Milestone         | Goal                                                                     | Ends when                             |
| ----------------- | ------------------------------------------------------------------------ | ------------------------------------- |
| v0.5 content      | New home page, one injury template, rule-based assistant, game, 11 pages | All 11 injuries open a page           |
| v0.5 comments     | Comments, reactions, admin login; the `reviews` feature removed          | Readers can comment on the live site  |
| v0.6 agent        | A Python service that answers from the site's own content, with sources  | It passes its set of sample questions |
| v0.7 contributors | Other people write posts, the admin approves them                        | An unapproved post is never public    |

v0.5 comments starts before v0.5 content is finished: the backend is the focus now, in the order
given in `docs/product.md`.

Two decisions must be recorded before their phase starts:

- **v0.5 comments** stores a display name and adds an admin account: ADR 0023, accepted.
- **v0.6 agent** sends a reader's question to an AI service, so it needs an ADR on health data:
  ADR 0022, proposed.

## Before v0.5

The old milestones, Phase 1 to Phase 3, built the 3D pages, the narration and the hosting. Their
open issues are either moved to a milestone above or closed; no new issue goes there.

Later, without a date: gait analysis from phone video, on the device.
