# 23. Admin login with GitHub, and comments approved before they appear

- Status: Proposed (would amend ADR 0005 and ADR 0008)
- Date: 2026-12-31
- Issue: #29

## Context

v0.5 lets readers comment under a nickname, and the maintainer answer them. Two rules stand in the
way today:

- ADR 0008 stores nothing about readers. A comment on an injury page can hold a name and health
  details ("tôi đau gối 3 tháng"). It asks for a new ADR and legal advice before personal data is
  stored.
- ADR 0005 protects the admin routes with one shared key, and calls that not good enough for a
  public launch.

The site (`pages.dev`) and the API (`onrender.com`) are different sites to a browser, and some
browsers block a login cookie between them.

Rejected:

- **Email and password.** Hashing, recovery and brute-force protection, all for one person.
- **A JWT instead of a session.** Signing out could not end it on the server.
- **Comments that appear at once.** Spam, bad advice and other people's health details would be
  public until someone notices.
- **A hosted comment service.** Most ask readers for an account, and the data leaves our control.

## Decision

**Login**

1. The one admin signs in with GitHub (OAuth with `state` and PKCE, no scopes). Only the GitHub
   account id set in the API's configuration gets in. Everyone else gets the same refusal.
2. A session is a random token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. Postgres keeps only
   its hash and expiry. It lasts 7 days, and signing out deletes it. GitHub's own token is
   used once and not kept.
3. The inbox is a page the API serves at `/admin`, so the cookie stays on one site and no domain has
   to be bought first. A request that changes something must come from that page (`Origin` check).
4. One guard protects every admin route. `ADMIN_API_KEY` is then removed.

**Comments**

5. A comment stores the page, a nickname, the text, its status and the time. No email, IP address,
   browser details or reader account.
6. Nothing appears until the admin approves it. The admin can approve, reject, reply or delete.
   Rejecting deletes the comment at once. One left waiting for 30 days is deleted too.
7. The form asks for a nickname, not a real name, asks readers not to share health details, and says
   that comments are public once approved. The admin rejects one that gives away both who wrote it
   and their health.
8. Anyone can ask for a comment to be deleted by sending another one. The admin deletes it without
   asking for proof.
9. Sending is rate limited. Pages load comments from the API after they open, and stay complete
   without them (ADR 0004).

**Order:** login, then the inbox, then the comments API, then the form on the pages. Removing the
`reviews` feature (#266) does not hold any of it up.

## Consequences

- No password to store, and signing out really ends the session.
- **Comments do not open to readers until the legal question is answered:** what Vietnam's Personal
  Data Protection Law asks of a site that stores these comments. The maintainer answers it. The login
  and the inbox can be built and used before that.
- Without the maintainer's GitHub account nobody can reach the inbox. Recovery is GitHub's, or a new
  account id in the configuration.
- Every comment waits for one person, so it may take days to appear. The form says so.
- Rejecting cannot be undone.
- Deleting without proof means someone can have another reader's comment removed. That is better than
  collecting data to prove who wrote it.
- `/admin` is a second, plain page outside the web app, with its own small amount of HTML.
- The free API sleeps (ADR 0015), so comments can take about a minute to load.
