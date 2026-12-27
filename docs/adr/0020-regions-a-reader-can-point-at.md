# 20. Regions a reader can point at

- Status: Accepted (amends ADR 0017, decision 4)
- Date: 2026-12-27

## Context

ADR 0017 gave `regions` a fixed list of eight: `knee-anterior`, `knee-medial`, `knee-lateral`,
`knee-posterior`, `hip`, `lower-leg`, `ankle`, `foot`. It only recorded the data. The home page of
v0.5 will use it: picking a spot on the legs names every injury felt there (HOME-1 in
`docs/product.md`).

The knee is split into four spots; below and above it the list is too coarse for that:

- `lower-leg` covers both the shin and the calf, so medial tibial stress syndrome and a calf
  strain would come up for the same spot.
- The Achilles page says "ngay trên gót", but the closest region was `ankle`, which it would
  share with an ankle sprain.
- `foot` does not tell the heel from the rest of the foot.
- Nothing fits the back of the thigh, where a hamstring problem can be felt.

Options considered:

- **Keep the list and explain in the note.** The reader picks the shin and reads about the calf.
  Rejected.
- **Add the new regions and keep `lower-leg`.** Two ways to say the same place, and each page
  chooses differently. Rejected.
- **Replace `lower-leg` and add the missing spots.** Chosen.

## Decision

1. **`lower-leg` is removed. `shin`, `calf`, `achilles`, `heel` and `thigh-posterior` are added.**
   The list is now: `knee-anterior`, `knee-medial`, `knee-lateral`, `knee-posterior`, `hip`,
   `thigh-posterior`, `shin`, `calf`, `achilles`, `ankle`, `heel`, `foot`.
2. **The Achilles page moves from `ankle` to `achilles`.** The other pages keep theirs.
3. The rest of ADR 0017, decision 4 stands: the list is fixed, and an injury lists every region
   where it is commonly felt.

## Consequences

- An injury page added from now on can name a spot, not half a leg. Most of the remaining eight
  pages need one of the new regions; each page's own PR chooses, from its sources.
- The home page has 12 spots to draw and to make big enough to tap, instead of 8. `achilles`,
  `heel` and `ankle` lie close together, so at 375 px they need care (#189).
- `docs/product.md` still groups its list of 11 injuries under four headings (HOME-2). Those are
  headings for reading, not values of `regions`.
- Old content that says `lower-leg` fails `pnpm check`. No page used it.
- The content hash of the Achilles page changes. No review is lost, because there are none
  (ADR 0019).
