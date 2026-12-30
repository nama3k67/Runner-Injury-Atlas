/**
 * The injury page's sections, in page order: the id of each heading, and its name in the
 * "Mục lục" menu and on the page. The only place a section id is written (#95), and the only place their order
 * is: the page and the menu both follow the key order here (#167).
 */
export const SECTION = {
  sim: { id: 'sim', label: 'Mô phỏng 3D' },
  symptoms: { id: 'trieu-chung', label: 'Triệu chứng' },
  redFlags: { id: 'red-flags', label: 'Khi nào cần đi khám' },
  differential: { id: 'de-nham', label: 'Dễ nhầm với' },
  // The game links to this id (GAME-4): do not rename it.
  causes: { id: 'nguyen-nhan', label: 'Vì sao runner bị' },
  mechanism: { id: 'co-che', label: 'Cơ chế' },
  rehab: { id: 'rehab', label: 'Phục hồi' },
  myths: { id: 'myths', label: 'Hiểu lầm phổ biến' },
  sources: { id: 'sources', label: 'Nguồn tham khảo' },
} as const;

/** The same for a short page (INJ-7). One with a simulation shows `SECTION.sim` before these. */
export const SHORT_SECTION = {
  signs: { id: SECTION.symptoms.id, label: 'Đau ở đâu, lúc nào' },
  differential: SECTION.differential,
  redFlags: SECTION.redFlags,
  care: { id: 'nen-lam', label: 'Nên làm gì, tránh gì' },
  sources: SECTION.sources,
} as const;

/** A section counts as reached this far from the top: links land at 64 px (scroll-padding-top). */
const REACHED = 120;

/**
 * The section being read: the last one, in page order, whose top has passed under the "Mục lục"
 * button. Position cannot tell two sections apart when they stand side by side, or when the page
 * ends before they reach the top: there the one the reader chose counts.
 */
export function currentSection(
  places: readonly { id: string; top: number }[],
  { height, atEnd, chosen }: { height: number; atEnd: boolean; chosen: string },
): string | undefined {
  const last = places.findLast((p) => p.top <= REACHED);
  const candidates = atEnd
    ? places.filter((p) => p.top >= 0 && p.top < height)
    : places.filter((p) => last && Math.abs(p.top - last.top) < 1);
  if (candidates.some((p) => p.id === chosen)) return chosen;
  return (atEnd ? places.at(-1) : (candidates[0] ?? places[0]))?.id;
}
