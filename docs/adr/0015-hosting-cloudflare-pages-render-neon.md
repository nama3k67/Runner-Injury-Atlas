# 15. Hosting: Cloudflare Pages for the web, Render and Neon in Singapore for the API

- Status: Proposed
- Date: 2026-11-29
- Issue: #33

## Context

Nothing is deployed. Phase 2 (`docs/backlog.md`) needs the app online before a clinician can
review it in place.

The constraints:

- **Static-first (ADR 0004).** `apps/web` prerenders to about 10 MB in 129 files under
  `apps/web/dist/client`. The largest assets are the anatomy GLBs (2.2 MB in total) and the
  narration audio (3.4 MB). Pages must work when the API is down.
- **A small API (ADR 0005).** One Node 22 bundle (`apps/api/dist/main.js`) and one Postgres
  database. Today its only live job is anonymous feedback. Nothing is reviewed yet (#32), so
  the review badge says "draft" whether the API answers or not.
- **No reader data (ADR 0008).** Hosts must not store request bodies. What they log about
  readers (IP, path, user agent) has to be known and stated.
- **Readers are in Vietnam.** Singapore is the nearest region that every candidate offers.
- **Solo maintainer, no budget, agent-run harness (ADR 0007).** Free tiers first. Deploys run
  from CI with secrets in a secret store, not by hand.

What was considered for the web:

- **Cloudflare Pages.** Chosen. Requests for static assets are free and unlimited. Limits are
  25 MiB per file and 20,000 files per site on the free plan, far above what we ship. Every PR
  gets a preview URL, which suits the human review step. Edge caching is close to Vietnamese
  readers.
- **GitHub Pages.** Free, and needs no new account because the repository is public.
  Rejected as the first choice because it has no preview deploy per PR. It stays the fallback.
- **Vercel Hobby.** Its terms exclude commercial use, and it adds nothing that Pages lacks for a
  static site.

What was considered for the API and the database:

- **Render web service in Singapore, with Neon Postgres in `aws-ap-southeast-1`.** Chosen.
  Render runs the existing `build` and `start` scripts unchanged. Neon's free plan has 1 GB per
  project and scales to zero after 5 minutes. The region is fixed when the project is created.
- **Fly.io.** About $2.19 a month per smallest machine, and no free allowance could be
  confirmed. Its Postgres is a database we would operate ourselves.
- **One VPS running Node and Postgres.** The cheapest as traffic grows, but backups, patching
  and TLS become the maintainer's job. Rejected for now.
- **Supabase.** Bundles auth and storage that ADR 0008 says we must not use, so it adds surface
  without benefit.

Prices and limits were read from the providers' documentation on 2026-11-29. No account was
created and no trial deploy was made.

## Decision

1. **The web goes to Cloudflare Pages.** A workflow deploys `apps/web/dist/client` with
   `wrangler pages deploy` after CI is green on `main`. PRs get preview deploys. The build sets
   `VITE_API_URL` to the API's public URL (`apps/web/src/api.ts` falls back to `localhost`).
2. **The API goes to a Render web service in Singapore, on the free instance first.**
   `CORS_ORIGIN` lists the Pages domain and the preview domain pattern. Express is told to trust
   exactly one proxy hop, so `ThrottlerGuard` limits each reader instead of Render's proxy
   address.
3. **The database is Neon in `aws-ap-southeast-1`, on the free plan.** Migrations run from the
   deploy workflow (`pnpm --filter @atlas/api db:migrate` against `DATABASE_URL`) before the new
   API version starts. The API never migrates a real Postgres on boot.
4. **Secrets live only in GitHub Actions secrets and Render's environment settings.**
   `DATABASE_URL`, `ADMIN_API_KEY` and the Cloudflare API token are never committed.
5. **No analytics.** Cloudflare Web Analytics and similar products stay off. Turning one on
   needs a new ADR (ADR 0008).
6. **Order.** The web deploys first, on its own, because it already works without the API. The
   API deploys only after #25 has proved it on a real Postgres server.
7. **When to pay.** Move the API to a paid Render instance (about $7 a month) once the review
   badge carries a real decision, that is, when the first content is published (Phase 2 gate).
   A sleeping API would then show reviewed content as "draft" for up to a minute.
8. **Rollback.** Web: promote the previous deploy in the Pages dashboard or redeploy an earlier
   commit. API: redeploy the previous commit on Render. Migrations must stay backwards
   compatible with the previous API version so that an API rollback never needs a database
   rollback.
9. **Domains.** Until #34 picks a name, the site runs on `*.pages.dev` and `*.onrender.com`.

## Consequences

- Running cost is $0 until decision 7, then about $7 a month.
- Pages stays up when the API is down, and every PR can be reviewed at a preview URL.
- The free Render instance sleeps after 15 minutes without traffic and takes about a minute to
  wake. During that time feedback cannot be sent and the badge falls back to "draft". This is
  acceptable only while nothing is published.
- Three new accounts (Cloudflare, Render, Neon), each with its own terms, dashboard and outage
  history. Moving off any of them later means new secrets and a database dump and restore.
- Readers' IP addresses, paths and user agents reach Cloudflare's and Render's logs. We do not
  control how long those logs are kept. Request bodies are not logged by the API, and no host
  is configured to store them.
- Free plans change without notice. A tighter limit or a removed free tier means acting on this
  ADR again.
- Preview deploys call the production API. They can write feedback rows, which the admin
  inbox has to tolerate.
- The shared `ADMIN_API_KEY` (ADR 0005) becomes reachable on the internet. It is long and lives
  only in secret stores, but it is still not reviewer authentication, which remains a Phase 2
  item.
- Not yet verified: that `wrangler` serves `itbs/index.html` at `/itbs` with the trailing-slash
  behaviour the prerendered links expect, and the real latency from Vietnam to Render and Neon
  in Singapore.
