---

description: Take one slice from an approved issue to a PR the maintainer can try
argument-hint: <issue number or short description>
---

Work on: $ARGUMENTS

Follow docs/process.md, "How one piece of work moves".

0. **Size.** Say "small" or "feature" in one line (docs/process.md). Small work skips step 1.
1. **Agree.** Read the issue with `gh issue view <n>`. Given a description instead of a number, or an
   issue labelled `draft`, write it with .github/ISSUE_TEMPLATE/feature.yml, on one screen. Make the
   choices yourself and show the result, not options. With a screen, first draw every screen and
   state it adds or changes, on a phone and a desktop, from `docs/design/`. Show it and wait for one
   OK. Then save it without `draft` and note the date of the OK. This is the only planned stop.
2. **Plan for yourself.** Look at the work in progress: `gh pr list --json number,title,files`,
   `git worktree list`, and `git -C <dir> status --short` in each worktree. If it shares files with
   this slice, stack on it or wait. Do not ask the maintainer to approve the plan.
3. **Build.** Work in the task's own worktree. Contracts first, then failing tests, then code. Where
   something is unclear, take the simplest option and keep a one-line note for the PR. Ask only for
   the reasons in docs/process.md.
4. **Verify.** `pnpm check`, and `pnpm e2e` if UI, API routes or contracts changed. Then go through
   the checklist yourself, in a browser when there is a screen, and compare it with the approved
   design. Fix until all of it works,
   without weakening any test, schema or guard rule.
5. **Hand over.** Open the PR with .github/pull_request_template.md. Write "Summary" last, in plain
   English, for someone who has not followed the work: no file names, no code names. Copy the
   checklist from the issue word for word. Put everything else under "Details".

If a guard hook blocks an edit, do not look for another way to make the same change. Read the
message, take the route it names, or stop and ask.
