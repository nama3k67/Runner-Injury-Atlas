# Vietnamese style

The reader is a runner, not a clinician. The page answers first and explains on demand.

- **Answer first.** The first sentence of every section says what the reader most needs;
  the detail follows.
- **Plain words, then the term.** Name a structure in everyday Vietnamese first, with the
  term in brackets once: "dải chậu chày (ITB)". After that, use the term id's Vietnamese
  name from `content/terms/` consistently.
- **Written so a beginner can picture it.** Say where the part is on the body before saying what
  is wrong with it, and tell signs by moment: "Sáng ngủ dậy", "Khi chạy", "Khi bóp nhẹ vào gân".
- **No unexplained name.** Another condition or structure gets one plain sentence on the spot, and
  a "Đọc thêm" link: this site's own page when it exists, otherwise an easy Vietnamese page from a
  hospital. Such a link explains a word; it is not a source.
- **Name the action.** "Tập kiễng gót", not "tập mạnh dần cơ bắp chân".
- **Match the strength of the source.** "có liên quan đến" for an association, "gây ra" only
  when the source shows cause. "có thể", "thường" when the source says may or often. Never
  turn a hypothesis into a fact because it reads better.
- **No diagnosis and no personal advice.** Describe what is typical and what a clinician
  checks. Write "nên đi khám" with the reason, never "bạn bị".
- **Numbers** carry their unit and, when it matters, the population: "ở runner nam
  trưởng thành". Simulation values are "minh họa", never measurements.
- **Sentences** short; one idea each. Lists for steps and symptoms, prose for explanations.
- Code, ids and comments stay in English; everything the reader sees is Vietnamese.

## Narration (`tour.json`)

The test: a child in first grade can follow it, by ear, once.

- **At most seven steps,** one or two short sentences each.
- **One idea for the whole narration:** why it hurts. What does not serve it stays on the page.
- **One hard name,** the part that hurts or causes the pain, said once with "Nó tên là …". Compare
  what happens to something from every day: a finger pressing a sponge, a rubber band.
- **No study names, numbers, angles or measuring methods.** They belong in the written sections.
- **The scene shows what the line says,** while it says it. Nothing on the screen may say the opposite.
- **Point at what the model has:** a term id, or a part named in `MODEL_PARTS`
  (`packages/content-schema/src/schemas.ts`). A knee model moves by angle and run mode, a foot-contact
  model by `way`, `moment` and `play` (ADR 0021).
- **Simple is not stronger.** Every claim is on the page with its source, and the line says no more
  than that source: "có thể", "chưa ai biết chắc".
- **It ends with what to do,** and when to see a doctor.

The maintainer approves the wording. Do not reword a line afterwards, not even to fix it: report it.

Examples: `content/injuries/itbs/tour.json`, `content/injuries/pfps/tour.json`, and the seven lines for
Achilles in issue #248 (its "Narration, word for word" table).
