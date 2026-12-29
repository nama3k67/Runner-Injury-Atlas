# Product: what is being built now

The short version of the business requirements, for whoever builds. Codes such as `INJ-3` are
used in issues, tests and PRs. Data, API and later phases get their detail here when their work
starts. If this page and an issue disagree, ask the maintainer.

Ideas and design are worked out outside this repository. What is decided is written here, then
turned into issues; building happens from the issues. An idea that is not on this page is not
ready to build.

**The product.** A Vietnamese site where a self-taught runner shares what he learned about
running injuries: read, look at it in 3D, ask the assistant, play, comment. It is also a
portfolio project for a NestJS backend and, later, a Python AI service.

**How it should feel.** Simple and sensible before clever. Written for runners, not clinicians.
Do not add a block, a label or a feature that is not listed here.

## Phases

| Phase             | The reader gets                                                          | Done when                                    |
| ----------------- | ------------------------------------------------------------------------ | -------------------------------------------- |
| v0.5 content      | New home page, one template for injury pages, rule-based assistant, game | All 11 injuries in the list open a page      |
| v0.6 agent        | Questions in their own words, answers with sources                       | The agent passes its set of sample questions |
| v0.5 comments     | Comments with a nickname, replies from the author                        | The admin inbox works before comments open   |
| v0.7 contributors | Posts by other people, approved by the admin                             | An unapproved post is never public           |

The phases are listed in the order they are built: the agent comes before comments (ADR 0022).

Out of scope: reader accounts, leaderboards, diagnosis, training plans, an English version.

The 11 injuries, by region:

- Hip and thigh: gluteal tendon pain, hamstring tendon pain.
- Knee: patellofemoral pain, ITBS, patellar tendon pain.
- Lower leg: medial tibial stress syndrome, calf strain.
- Ankle and foot: Achilles tendon pain, ankle sprain, plantar heel pain, bone stress injury.

## Rules that hold everywhere

- **BR-1.** No clinical review (ADR 0019). Every claim has a source, and the site never says a
  professional checked it.
- **BR-2.** The site does not collect who its readers are (ADR 0008).
- **BR-4.** Warnings about seeing a doctor come only from that page's own `redFlags`.
- **BR-5.** The game gives no training advice and never asks for the player's real distances.
- **BR-8.** One painful spot is not one injury. The page and the assistant name possibilities,
  never a conclusion. Never write "bạn bị…".

## v0.5 content: requirements

### Home

| Code   | Requirement                                                                                                                                                                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HOME-1 | Picking a spot on the 2D legs shows a short text note naming every injury felt there, as plain links. It says "Có thể do…", never a conclusion (BR-8). The spots and the injuries come from `regions`, not from the component                                       |
| HOME-2 | A plain list of the injuries, under four region headings, with those not written yet (INJ-9). A heading or a spot shows only when an injury needs it, so a new page appears by itself. An injury is listed once, under the first of its `regions`. No status labels |
| HOME-3 | One "Hỏi trợ lý" button in the note opens the assistant with "Tôi đau ở …" filled in; it does not ask for the place again. Built with the assistant (#190)                                                                                                          |
| HOME-4 | Light look by default, night look by choice, remembered and applied to every page. There is no "follow the system"; a reader who had chosen it gets light                                                                                                           |
| HOME-5 | The home page never downloads the 3D model                                                                                                                                                                                                                          |
| HOME-6 | The game is an item in the menu. The home page does not advertise it. Until there is a game, the header has no menu                                                                                                                                                 |

### Injury page

| Code  | Requirement                                                                                                                                                                                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INJ-1 | One template: introduction, simulation, chart, then the sections. A new injury is new data, not a new page                                                                                                                                                                                  |
| INJ-2 | "Triệu chứng" and "Khi nào cần đi khám" are always open, right after the simulation. The second has a red heading on a plain card, no pink background, and lists "Nên đi khám nếu" before "Đi khám ngay nếu"                                                                                |
| INJ-3 | A "Mục lục" button near the top stays in view and opens a list right under itself, with the section being read marked. Choosing an item scrolls to it and opens it if folded. Works by keyboard                                                                                             |
| INJ-4 | Narration with its text beside it: pause, back, next. Moving the model by hand pauses it                                                                                                                                                                                                    |
| INJ-5 | Moving the knee angle or choosing a run mode changes the explanation, from the simulation data                                                                                                                                                                                              |
| INJ-6 | Without WebGL: a message, with a still picture only when one shows this injury, the 3D controls hidden, all text readable                                                                                                                                                                   |
| INJ-7 | An injury without a simulation is a short page with four parts and its sources: signs, what it is confused with, when to see a doctor, what to do and avoid. No empty 3D frame                                                                                                              |
| INJ-8 | A note says the text is compiled from research, is for reference, and is written by a self-taught runner. No "Bản nháp", no "đã duyệt"                                                                                                                                                      |
| INJ-9 | An injury whose page is not written yet still has its name in the home list. Its page has the title, "Trang này đang được viết" and a link to the home page, and no medical text. It has no spot on the legs, the assistant never suggests it, and it does not count as one of the 11 pages |

### Assistant (rules in the browser, no AI yet)

| Code  | Requirement                                                                                                            |
| ----- | ---------------------------------------------------------------------------------------------------------------------- |
| AST-1 | The "Hỏi trợ lý" button is always at the bottom right, on the home page and every injury page                          |
| AST-2 | It asks about danger signs first. If there is one, it stops suggesting and says to see a doctor                        |
| AST-3 | It suggests from place and timing: "Giống nhất với" or "Có thể giống với", with the reason and the other possibilities |
| AST-4 | A suggestion opens the page and, when there is a simulation, points at the place that hurts                            |
| AST-5 | It runs in the browser only. No request carries the reader's answers, also when the agent is open                      |

### Game: 10 tuần tới 21 km

| Code   | Requirement                                                                                                                                           |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAME-1 | Each week offers four long runs with their distance shown: easy week, same, +10%, +30%, counted from the longest run of the last four weeks           |
| GAME-2 | The rules are pure functions in `packages/sim`. The same choices always give the same result                                                          |
| GAME-3 | Three endings: finished, hurt, out of time. Always +10% is hurt in week 6; always +30% in week 3; two weeks up then one easy week finishes in week 10 |
| GAME-4 | A short explanation after each choice. The ending links to "Vì sao runner bị"                                                                         |
| GAME-5 | No login. The best result stays on the device, and the game works when it cannot be saved                                                             |
| GAME-6 | The screen always says the rules are simplified and "không phải giáo án", with the study it draws on                                                  |

### Sharing and search

| Code  | Requirement                                                                                         |
| ----- | --------------------------------------------------------------------------------------------------- |
| SEO-1 | Each page has its own title and description. The ITBS title has both the Vietnamese name and "ITBS" |
| SEO-2 | Each page has a 1200×630 share picture, with absolute URLs in the prerendered HTML                  |
| SEO-3 | A sitemap with the home page, the game and every injury page                                        |

On every screen: no sideways scroll at 375 px, touch targets of at least 44 px, text contrast of
at least 4.5:1 in both looks, and everything usable by keyboard.

## v0.6 agent: requirements

Proposed with ADR 0022. Nothing here is built before that ADR is accepted.

| Code  | Requirement                                                                                                                                                                                            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AGT-1 | A reader asks one question in Vietnamese, in their own words, from the "Hỏi trợ lý" button, and gets a short answer with links to the sections and sources it used                                     |
| AGT-2 | Before the first question, a notice says it is sent to an AI provider abroad, which one and how long it may be kept, and asks for no names or contact details. Nothing is sent until the reader agrees |
| AGT-3 | Danger signs are asked about first (AST-2). With one, the reader is told to see a doctor and no question is sent                                                                                       |
| AGT-4 | It answers only from the site's published pages. When they do not cover the question, it says so. It never diagnoses (BR-8)                                                                            |
| AGT-5 | Questions and answers are not stored, logged or sent to analytics                                                                                                                                      |
| AGT-6 | When it is asleep, over its daily cap or failing, the screen says so and offers the rule-based assistant                                                                                               |

## Look

Approved in a trial on 2026-12-26. The pictures show how the parts sit together. **Colours, sizes,
components and drawings are in `docs/design/`**; take values from there, never from a picture. The
other nine injuries follow the ITBS page.

| Screen           | Picture                                              |
| ---------------- | ---------------------------------------------------- |
| Home, light      | ![Home page, light look](images/v0.5/home-light.jpg) |
| Home, night      | ![Home page, night look](images/v0.5/home-night.jpg) |
| Injury page, top | ![ITBS page, light look](images/v0.5/itbs-light.jpg) |
| Home, phone      | ![Home page on a phone](images/v0.5/home-phone.jpg)  |

## Order of work

Next, in this order:

1. The names of the injuries that have no page yet, on the home page (INJ-9).
2. The agent's sample questions, then the agent on a developer's machine until it passes them.
3. The API endpoint in front of it (AGT-5, AGT-6).
4. The assistant's screen: danger signs and rules first (AST-1 to AST-5, HOME-3), then the agent
   (AGT-1 to AGT-4).

The rest of v0.5 content, the remaining short pages, the game and SEO, can be done at any time
beside it. Comments start after the agent.

### v0.5 content

1. The design tokens in `styles.css`, with a test that compares them to `docs/design/tokens.json`.
   Then the injury page template for ITBS and patellofemoral pain, without the review badge
   (INJ-1 to INJ-6, INJ-8).
2. The home page and both looks (HOME-1, HOME-2, HOME-4, HOME-5).
3. The assistant, with its button in the home page's note (AST-1 to AST-5, HOME-3).
4. Short pages for the other nine injuries, one PR each (INJ-7), written by the
   `add-injury` skill. Achilles comes first: its text is in the skill's `example-achilles.md`.
5. The game: rules first, then the screen (GAME-1 to GAME-6, HOME-6). It depends on nothing
   above and can be done at any time.
6. Titles, share pictures and the sitemap (SEO-1 to SEO-3).
