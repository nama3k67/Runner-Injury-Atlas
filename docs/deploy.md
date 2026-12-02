# Deploy

How `main` reaches readers (ADR 0015). `.github/workflows/deploy.yml` runs after CI succeeds on
a push to `main`. Its two jobs run in parallel:

- **Web to Cloudflare Pages:**
  1. Build `apps/web` with `VITE_API_URL`.
  2. Run `wrangler pages deploy` to the production branch of the `runner-atlas` project.
  3. Check that `/itbs/` on the new deploy is the ITBS page.
- **API to Render:**
  1. Migrate Neon with `db:migrate`.
  2. Call the Render deploy hook for this exact commit (`&ref=<sha>`).
  3. Wait until `/api/health` reports that commit as its `version`.

The web does not wait for the API. Pages works when the API is down.

PRs get preview deploys from the Pages Git integration, and those previews call the production
API (ADR 0015).

## Secrets and variables

| Name                     | Kind     | Where                              | What it allows                                                          |
| ------------------------ | -------- | ---------------------------------- | ----------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`   | secret   | GitHub `production` environment    | Account → Cloudflare Pages → Edit, nothing else                         |
| `CLOUDFLARE_ACCOUNT_ID`  | secret   | GitHub `production` environment    | Names the account; not a credential on its own                          |
| `DATABASE_URL`           | secret   | GitHub `production` env and Render | Neon, direct (unpooled) connection string; full access to the database  |
| `RENDER_DEPLOY_HOOK_URL` | secret   | GitHub `production` environment    | Starts a deploy of the API service; anyone with the URL can redeploy it |
| `ADMIN_API_KEY`          | secret   | Render only                        | The admin and reviewer endpoints (ADR 0005)                             |
| `CORS_ORIGIN`            | setting  | Render                             | `https://runner-atlas.pages.dev,https://*.runner-atlas.pages.dev`       |
| `TRUST_PROXY_HOPS`       | setting  | Render                             | `1`, Render's proxy (ADR 0015)                                          |
| `VITE_API_URL`           | variable | GitHub `production` environment    | The API's public URL ending in `/api`; baked into the site              |

Both deploy jobs run in the `production` environment (Settings → Environments), which only
`main` may use, so its secrets never reach a PR run. `db:migrate` reads `DATABASE_URL` only;
the admin key stays on Render.

Never commit any of them. To rotate one, replace it in its store and re-run the workflow.

## One-time setup

1. Add the secrets and the variable above to the `production` environment.
2. Merge the PR that adds the workflow. It only runs from `main`, so it cannot be tried on a
   branch. Watch the first run.
3. When a run has succeeded, turn off the other deploy paths so that only this workflow
   deploys production:
   - **Pages:** `runner-atlas` → Settings → Builds → Branch control. Turn off automatic
     production deployments, and keep preview deployments on.
   - **Render:** API service → Settings → Auto-Deploy: Off. A deploy hook call with `ref`
     also turns it off.

## Rollback (ADR 0015, decision 8)

- **Both, to an earlier commit:** Actions → Deploy → Run workflow, with the commit SHA from
  `main`. This runs the migrations of that commit. Those are a subset of the current ones and
  change nothing, because migrations stay backwards compatible. The database is never rolled
  back.
- **Web only, fastest:** in the Pages dashboard, open Deployments and choose
  "Rollback to this deployment" on an earlier production deploy.
- **API only, fastest:** in Render, open the service's Events or Deploys page, and choose
  "Rollback" on an earlier deploy.

After a dashboard rollback, `main` and production differ until the next deploy. Fix forward on
`main` soon.

## When a run fails

- **Web build:** the "Build the prerendered site" step needs `VITE_API_URL` in the
  `production` environment.
- **Migrate:** check `DATABASE_URL`. It is the direct Neon connection, not the pooler. The API
  keeps running the previous version.
- **Deploy this commit on Render:** the step needs the secret `RENDER_DEPLOY_HOOK_URL` in the
  `production` environment (Render → API service → Settings → Deploy Hook).
- **Wait for Render:** the run fails after 10 minutes. Read the deploy log in Render. The
  previous version keeps serving until a new one is healthy.
