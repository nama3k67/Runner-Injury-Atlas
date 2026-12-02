/**
 * The injury page's sections, in page order: the id of each heading and its label in the
 * "Mục lục" menu. The only place a section id is written (#95); components read it from here.
 */
export const SECTION = {
  sim: { id: 'sim', label: 'Mô phỏng 3D' },
  redFlags: { id: 'red-flags', label: 'Đi khám' },
  mechanism: { id: 'co-che', label: 'Cơ chế' },
  causes: { id: 'nguyen-nhan', label: 'Nguyên nhân' },
  symptoms: { id: 'trieu-chung', label: 'Triệu chứng' },
  tests: { id: 'test', label: 'Bài test' },
  rehab: { id: 'rehab', label: 'Phục hồi' },
  myths: { id: 'myths', label: 'Hiểu lầm' },
  terms: { id: 'terms', label: 'Từ điển' },
  feedback: { id: 'feedback', label: 'Góp ý' },
  sources: { id: 'sources', label: 'Nguồn' },
} as const;
