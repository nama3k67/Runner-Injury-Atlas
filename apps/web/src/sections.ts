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

/** The same for a short page (INJ-7), an injury without a simulation. */
export const SHORT_SECTION = {
  signs: { id: SECTION.symptoms.id, label: 'Đau ở đâu, lúc nào' },
  differential: SECTION.differential,
  redFlags: SECTION.redFlags,
  care: { id: 'nen-lam', label: 'Nên làm gì, tránh gì' },
  sources: SECTION.sources,
} as const;
