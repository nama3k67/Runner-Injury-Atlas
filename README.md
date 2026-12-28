# Runner Injury Atlas

> **Runner Atlas** — từ điển tương tác về chấn thương chạy bộ, bằng tiếng Việt,
> xoay quanh mô phỏng 3D giải phẫu thật. Mỗi nhận định đều có nguồn.

An interactive, source-cited dictionary of running injuries. Each injury gets one focused
page built around a real-anatomy 3D simulation that explains _why_ it hurts, not just where.
First injury: iliotibial band syndrome (ITBS).

**Live site: <https://runner-atlas.pages.dev/>**

[![The ITBS 3D simulation at 30° of knee flexion: the iliotibial band presses the fat pad that lies between it and the lateral femoral epicondyle, with labelled structures and the explanation beside it](docs/images/itbs-3d.jpg)](https://runner-atlas.pages.dev/itbs/)

_The ITBS page with the knee at 30°, inside the compression zone. The compression level is an
illustration, not a measurement._

**Status: v0.4, public preview.** Written by a self-taught runner from published research;
no clinician has reviewed it. This is educational material, not medical advice.

## Why this repository might interest you

- **Agent-first engineering.** Most code is written by AI agents inside an engineered
  harness: guard hooks, contracts, content rules and real-stack tests the agent can run
  itself. See [docs/process.md](docs/process.md).
- **A hard gate for AI-drafted health content.** Claims must cite real sources, the claims that
  could hurt someone may rest only on sources a human has read, and an agent is technically
  blocked from publishing. See [ADR 0019](docs/adr/0019-maintainer-publishes-without-clinical-review.md).
- **Full stack in one typed monorepo.** TanStack Start + React, NestJS + Drizzle + Postgres,
  shared zod contracts, real anatomy data from BodyParts3D.

## Quick start

Requires Node 22+ and pnpm 10.

```bash
pnpm install
pnpm check            # lint, typecheck, tests, content validation
pnpm dev:api:pglite   # API on :3001 with in-process Postgres (no Docker)
pnpm dev:web          # web on :3000
pnpm e2e              # Playwright against the real stack
```

`pnpm e2e` uses ports 3000 and 3001. While a dev server or another worktree has them, pick two
others: `WEB_PORT=3100 API_PORT=3101 pnpm e2e`.

With a real Postgres instead: `docker compose up -d`, copy `apps/api/.env.example` to
`apps/api/.env`, then `pnpm --filter @atlas/api db:migrate && pnpm dev:api`. To run the API
tests on it, start from an empty, migrated database (`docker compose down -v` resets it) and
set `TEST_DATABASE_URL` to the same URL before `pnpm --filter @atlas/api test`.

## Architecture

```
content/ (JSON, human-published) ─► packages/content-schema ──► apps/web (prerendered pages)
                                          │ content hash              │  fetch
tools/anatomy-pipeline ──► GLB + landmarks                            ▼
                                                    packages/contracts ◄──► apps/api (NestJS)
packages/sim (pure maths) ──► 3D scene                                       │ Drizzle
                                                                             ▼
                                                                         Postgres
```

| Path                      | Role                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `apps/web`                | TanStack Start, React 19, prerendered static pages                                 |
| `apps/api`                | NestJS 12, Drizzle, Postgres: anonymous content feedback                           |
| `packages/contracts`      | zod request/response schemas shared by both apps                                   |
| `packages/content-schema` | Content schemas, loader, cross-file rules, content hashing                         |
| `packages/sim`            | Deterministic simulation maths with tests                                          |
| `content/`                | Injuries, dictionary terms, guided-tour script, sources                            |
| `tools/harness`           | Agent guard hooks and commit checks                                                |
| `tools/anatomy-pipeline`  | BodyParts3D meshes to web-ready GLB                                                |
| `docs/`                   | [Process](docs/process.md), [ADRs](docs/adr/README.md), [roadmap](docs/backlog.md) |

## What works today, and what does not

Works: content pipeline with validation, ITBS page rendered from data, the feedback
and review API, unit, integration and browser tests for all of it, and the
ITBS 3D rig in React Three Fiber (knee and hip-drop sliders, compression shown on the ITB and
fat pad, layers, picking, labels, camera presets, run modes and the gait chart) and the guided
tour read by the browser's voice, and the long-form ITBS sections as data.

Next: the [v0.5 requirements](docs/product.md).
Open work is tracked in [issues](https://github.com/nama3k67/runner-injury-atlas/issues), one
milestone per phase of the [roadmap](docs/backlog.md).

## Licences and attribution

3D anatomy: BodyParts3D, © The Database Center for Life Science, licensed under
CC BY-SA 2.1 Japan. Derived meshes in this repository are shared under the same licence.
See [NOTICE.md](NOTICE.md). A licence for the code has not been chosen yet.
