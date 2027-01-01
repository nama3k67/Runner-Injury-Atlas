# 23. Login with a password or Google, and comments that appear at once

- Status: Accepted (amends ADR 0005 and ADR 0008)
- Date: 2026-12-31, comments part changed by the maintainer on 2027-01-01
- Issue: #29

## Context

v0.5 lets readers comment under a display name and answer each other, like on any ordinary site.
Two rules stand in the way today:

- ADR 0008 allows no user table and stores nothing about readers. A comment on an injury page can
  hold a name and health details ("tôi đau gối 3 tháng"). It asks for a new ADR and legal advice
  before personal data is stored.
- ADR 0005 protects the admin routes with one shared key, and calls that not good enough for a
  public launch.

The site (`pages.dev`) and the API (`onrender.com`) are different sites to a browser, and some
browsers block a login cookie between them.

Rejected:

- **GitHub as the only login.** Less to build, but the maintainer wants the common ways to sign in,
  which also suit readers if they ever get accounts.
- **Accounts for readers now.** We would store their emails on a site about injuries, need a service
  to send emails, and wait for the legal answer below before anyone could sign up.
- **A JWT instead of a session.** Signing out could not end it on the server.
- **Approving every comment first.** Safer, but a reader would wait days to see their words, and the
  maintainer would have to check every day. These are readers' opinions, not the site's content.
- **Login to comment or react.** Most people would leave instead of signing up for one tap.
- **A hosted comment service.** Most ask readers for an account, and the data leaves our control.

## Decision

**Login**

1. There are two ways to sign in to the same account: email and password, or Google.
2. **Sign-up is closed.** Accounts live in a `users` table with a role. The only one is the
   maintainer's, made with a command on their machine. Readers have no accounts; opening
   sign-up needs a new ADR.
3. **Password:** hashed with Argon2id, at least at OWASP's minimum settings. The same command sets a
   new one and ends every session, so no email is sent. Failed attempts are limited, and
   the answer never says which part was wrong.
4. **Google:** OpenID Connect with `state` and `nonce`. The maintainer links Google once, while signed
   in with the password. After that the account is found by Google's permanent user id (`sub`), never
   by email. A Google account that is not linked is refused. Google's tokens are not kept.
5. **Session:** a random token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. Postgres keeps only
   its hash and expiry. It lasts 7 days, and signing out deletes it.
6. The inbox is a page the API serves at `/admin`, so the cookie stays on one site and no domain has
   to be bought first. A request that changes something must come from that page (`Origin` check).
7. One guard checks the session and the role on every admin route. `ADMIN_API_KEY` is then removed.

**Comments**

8. A comment stores the page, a display name, the text, the comment it answers, its reaction counts
   and the time. No email, IP address, browser details or reader account. An empty name shows as
   "Khách".
9. A comment appears as soon as it is sent. Readers can answer a comment, one level deep. The list
   says "Ý kiến người đọc, không phải lời khuyên y tế."
10. The admin can answer and delete. Only the admin's answers carry the label "Tác giả". Deleting a
    comment deletes its answers too, and cannot be undone. The admin deletes one that gives away both
    who wrote it and their health.
11. The form asks readers not to use a real name, and says that everyone can read the comment and that
    sending it means agreeing to have it stored and shown.
12. Reactions are five fixed emoji and are stored only as counts. The reader's browser remembers what
    it picked, and their display name.
13. Against spam: no links, and sending and reacting are rate limited without storing the address.
14. Anyone can ask for a comment to be deleted by answering it. The admin deletes it without asking
    for proof.
15. Pages load comments from the API after they open, and stay complete without them (ADR 0004).

**Order:** login with a password, then comments with their page for the admin, then reactions. Login
with Google can follow at any time, and removing the `reviews` feature (#266) holds nothing up.

## Consequences

- Signing out really ends the session, and either way in works if the other fails.
- We store one password hash and must look after it: hashing, limits on attempts, a way to reset.
- Readers can get accounts later without starting over: the table, roles and sessions are there. They
  would still need sign-up, email confirmation and a reset by email.
- The Google button needs a client id and secret, which the maintainer creates in Google Cloud.
- Node 22, which the project uses, has no Argon2id of its own. The first login PR either moves to
  Node 24 or adds a library.
- **Comments do not open to readers until the legal question is answered:** what Vietnam's Personal
  Data Protection Law asks of a site that stores these comments, and whether pressing "Gửi" under
  that sentence is enough consent. The maintainer answers it. The login
  and the inbox can be built and used before that.
- Resetting the password needs access to the production database, which only the maintainer has.
- Spam, bad advice or someone's health details can be public until the admin deletes them.
- Readers cannot edit or delete their own comment, and two can use the same name.
- Someone determined can react more than once. The counts are for fun, not for decisions.
- Deleting without proof means someone can have another reader's comment removed. That is better than
  collecting data to prove who wrote it.
- `/admin` is a second, plain page outside the web app, with its own small amount of HTML.
- The free API sleeps (ADR 0015), so comments can take about a minute to load.
