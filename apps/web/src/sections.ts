/**
 * The injury page's sections, in page order: the id of each heading and its label in the
 * "Mục lục" menu. The only place a section id is written (#95), and the only place their order
 * is: the page and the menu both follow the key order here (#167).
 */
export const SECTION = {
  sim: { id: 'sim', label: 'Mô phỏng 3D' },
  symptoms: { id: 'trieu-chung', label: 'Triệu chứng' },
  redFlags: { id: 'red-flags', label: 'Đi khám' },
  causes: { id: 'nguyen-nhan', label: 'Nguyên nhân' },
  tests: { id: 'test', label: 'Bài test' },
  mechanism: { id: 'co-che', label: 'Cơ chế' },
  rehab: { id: 'rehab', label: 'Phục hồi' },
  myths: { id: 'myths', label: 'Hiểu lầm' },
  terms: { id: 'terms', label: 'Từ điển' },
  feedback: { id: 'feedback', label: 'Góp ý' },
  sources: { id: 'sources', label: 'Nguồn' },
} as const;

export type SectionKey = keyof typeof SECTION;
