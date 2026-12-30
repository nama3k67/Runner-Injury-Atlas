# The short page

For an injury without a rehab plan (INJ-7 in `docs/product.md`). A simulation above the text is
optional (ADR 0021). The text answers four questions, in this order, and nothing else:

1. **Đau ở đâu, lúc nào.** Where the part is, then two to four signs, each tied to a moment.
2. **Dễ nhầm với.** Two or three conditions. Each has one sentence saying what it is, how it feels
   different, and a "Đọc thêm" link. One that is urgent says so here as well.
3. **Khi nào cần đi khám.** "Nên đi khám nếu", then "Đi khám ngay nếu". Never shorten these lists
   by dropping a condition the source states.
4. **Nên làm gì, tránh gì.** At most three things to do and three to avoid, then one honest sentence
   on how long it takes and that some people still have pain, when the source says so.

Two rules for the text:

- **Always explain a term.** A medical word the reader may not know ("cân gan chân", "bao hoạt dịch")
  gets one plain sentence saying what it is, with its own source. If the sources at hand do not
  explain it, find one that does; never drop the sentence.
- **Leave out a treatment the guidelines disagree on.** When one advises against it and another
  accepts it, the short page does not mention it. List it in the PR.

Then the sources. If a part grows past this, cut the weakest item instead of adding a heading.

## Files

`content/injuries/<slug>/` holds two files and nothing else; any other file or field fails
`pnpm check` (`shortInjurySchema` and `shortSectionsSchema` in
`packages/content-schema/src/schemas.ts`).

| File            | Holds                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `injury.json`   | `slug`, `title`, `regions`, `status`, `review`, `updatedAt`. No summary, model, structures, terms |
| `sections.json` | `symptoms`: `where`, `typical` (part 1), `differential` (2), `seeExpert` and `redFlags` (3)       |
|                 | `care`: `do`, `avoid` and the optional `outlook` (4)                                              |

Every text cites `[^rN]`. "Đọc thêm" is `readMore: { label, url }` on a `differential` item; it is
not a source, so the item still cites one. Its `url` is an https address, or `/<slug>` once this site
has that page. The page lists only the sources it cites, numbered from 1.
Once the page is published, `seeExpert`, `redFlags` and all of `care` cite only sources with a
checked note.

## Check table for the PR

The maintainer checks sentences, not whole papers. Put one row per claim in the PR description, the
"see a doctor" rows first:

| Câu trong bài | Nguồn | Mục trong nguồn | Link |
| ------------- | ----- | --------------- | ---- |

The link opens the exact place when the site allows it (`#:~:text=`); for a PDF give the page. Below
the table, list what the sources disagree on or do not say, and what the page chose.

## Example

`example-achilles.md` is the page the maintainer approved for its voice and shape.
