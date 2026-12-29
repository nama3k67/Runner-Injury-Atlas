import { describe, expect, it } from 'vitest';
import { currentSection } from './sections';

describe('currentSection, the one marked in "Mục lục" (#234)', () => {
  // Two cards side by side, as "Triệu chứng" and "Khi nào cần đi khám" are on a wide screen.
  const at = (scrollY: number) => [
    { id: 'sim', top: 300 - scrollY },
    { id: 'signs', top: 1000 - scrollY },
    { id: 'flags', top: 1000 - scrollY },
    { id: 'rehab', top: 2000 - scrollY },
    { id: 'sources', top: 2300 - scrollY },
  ];
  const read = (scrollY: number, chosen = '') =>
    currentSection(at(scrollY), { height: 800, atEnd: scrollY === 1600, chosen });

  it('is the last one whose top has passed under the button', () => {
    expect(read(500)).toBe('sim');
    expect(read(936)).toBe('signs');
    expect(read(1500)).toBe('signs');
  });

  it('is the first before any has', () => {
    expect(read(0)).toBe('sim');
  });

  it('is the chosen one of two side by side, and only there', () => {
    expect(read(936, 'flags')).toBe('flags');
    expect(read(500, 'flags')).toBe('sim');
  });

  it('at the end of the page is the last, or the chosen one that could not scroll higher', () => {
    expect(read(1600)).toBe('sources');
    expect(read(1600, 'rehab')).toBe('rehab');
    expect(read(1600, 'sim')).toBe('sources');
  });
});
