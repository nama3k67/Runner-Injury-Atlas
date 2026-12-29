# 22. An agent that answers from the site's own content

- Status: Proposed (would amend ADR 0008 and ADR 0015)
- Date: 2026-12-29

## Context

`docs/product.md` plans an agent: readers ask in their own words and get an answer with sources.
The maintainer wants to build it before comments, because it is the part of the project they most
want to work on and it does not need a login.

The forces:

- **A question is likely to contain health details.** "Tôi đau gối khi xuống dốc" describes the
  reader's own body. ADR 0008 stores nothing of this kind, and asks for a new ADR and legal advice
  before anything stores personal data. Sending the question to an AI provider is not storing it
  here, but it does leave the site.
- **A wrong answer can hurt someone.** A reader with a danger sign must be sent to a doctor, not
  given exercises. The site never diagnoses (BR-8).
- **The content is small and already cited.** All of `content/injuries`, `content/terms` and
  `content/sources.json` is about 100 KB of JSON.
- **Pages work without the API (ADR 0004).** That stays true.
- **Little money.** The API runs on a free Render instance (ADR 0015). Every question costs money,
  and anyone can send one.

Read from the providers' pages on 2026-12-29:

- **Claude API:** inputs and outputs are deleted within 30 days by default. They can be kept for up
  to 2 years if a safety system flags them, and longer where the law requires. They are not used
  for training by default.
- **Render:** a free web service sleeps after 15 minutes and takes about a minute to wake. It
  cannot receive private network traffic. All free services in a workspace share 750 hours a
  month. The cheapest paid instance is $7 a month.

Options considered:

- **NestJS calls the AI provider itself.** The simplest: one service, one deploy, no second wake.
  Rejected only because a Python AI service is one of the goals of this project.
- **The browser calls the Python service directly.** It would need its own CORS, rate limit and
  spending cap, all of which belong in the API. Rejected.
- **A vector database.** Six pages do not need search. Rejected until the content no longer fits
  in one prompt.
- **A hosted agent platform (Claude Managed Agents).** It keeps the session history until someone
  deletes it, and one question with one answer needs no agent loop. Rejected.
- **An open model on our own server.** Questions would never leave our hosts, but it needs a
  machine we do not have the budget for. Rejected.
- **Storing questions to improve the answers.** Useful, but it is the health data ADR 0008 keeps
  out. Rejected.

## Decision

1. **The agent comes before comments.** The phase names do not change, only their order.
2. **Questions and answers are never stored or logged by us.** Not in Postgres, logs, error reports
   or analytics. Only counts are kept: requests and tokens per day, with nothing about the reader.
3. **The reader is told before the first question is sent.** The notice says that the question goes
   to an AI provider abroad, names it, says how long it may keep the text, and asks the reader not
   to write names or contact details. Nothing is sent until the reader agrees.
4. **Danger signs are asked about in the browser, before any AI call** (AST-2). A reader who has one
   is told to see a doctor, and no question is sent. The agent is also told to do the same when a
   question mentions one.
5. **The browser calls only NestJS.** `POST /api/ask` takes one short question and, optionally, the
   page it was asked from. The shapes are in `packages/contracts`. NestJS checks the input, limits
   the rate, enforces a daily cap, sets a timeout and calls the Python service.
6. **The daily cap is counted in Postgres,** because a counter in memory resets each time the free
   instance sleeps. A spending limit set with the provider is the second barrier.
7. **The answers come from a Python service in `apps/agent`.** It puts the content in the prompt and
   makes one call to the Claude API with the official SDK. No tools, no web search, no memory of
   earlier questions. The model is a setting, chosen with the sample questions.
8. **Every answer cites sections that exist.** The service checks each cited page and source
   against `content/` and rejects an answer that cites anything else. When the content does not
   cover a question, the agent says so.
9. **In production the agent reads only published pages.** The maintainer has then checked the
   sources behind their safety-critical claims (ADR 0019). Drafts are used only on a developer's
   machine.
10. **Sample questions decide when it opens.** About 30 in Vietnamese: ordinary questions, danger
    signs, "do I have X?", off-topic, and attempts to change its instructions. Every danger-sign and
    diagnosis question must pass, and at least nine in ten of the rest. They run by hand when
    the prompt, the model or the content changes, not on every PR, because each run costs money.
11. **Hosting starts free.** The Python service is a second free Render web service in Singapore.
    It has a public address, so it refuses any request without a secret that only NestJS and it
    hold. It moves to a paid private service when the wait or the shared hours become a problem.
    The provider's key is stored only on this service.
12. **When the agent is asleep, over its cap or failing, the reader is told so** and still has the
    rule-based assistant (#190) and every page.

## Consequences

- Readers can ask in their own words, and no login or table of questions is needed.
- **Health details leave the site.** We do not keep them, but the provider may for up to 30 days,
  or longer in the cases above. The notice makes that visible; it does not remove it.
- **The legal side is not checked.** Whether sending these questions abroad needs more than a notice
  under Vietnam's Personal Data Protection Law is an open question. The maintainer answers it
  before the agent opens to readers. Building and testing it with made-up questions does not wait.
- **We cannot see what readers ask.** Bad answers are found only through the sample questions and
  reader feedback.
- **The first answer can be slow.** Both services may be asleep, and they wake one after the other,
  so the wait can reach about two minutes.
- **The agent cannot open until pages are published,** which needs the maintainer to check their
  evidence notes. Today no page is published.
- It can still be wrong. Checking that a citation exists does not prove that it supports the
  sentence.
- A second language brings its own dependencies, tests and CI job, and a second service to deploy
  and keep patched.
- Costs move from $0 to a price per question, limited by the cap. When the cap is reached, readers
  wait until the next day.
- Comments, the admin login (#29) and the removal of the `reviews` feature wait until after the
  agent.
