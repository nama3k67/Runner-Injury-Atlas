import { parseContent } from '@atlas/content-schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { findInjury, content as real } from '../content';
import { SECTION, SHORT_SECTION } from '../sections';
import { ShortPage } from './ShortPage';

const source = (id: string) => ({
  id,
  citation: `Nguồn thử ${id}, 2026.`,
  url: `https://example.org/${id}`,
});

// Written out of order on purpose: the page numbers sources as the reader meets them.
const content = parseContent({
  'sources.json': ['r1', 'r2', 'r3', 'r4'].map(source),
  'injuries/thu/injury.json': {
    slug: 'thu',
    title: { plain: 'Đau thử', vi: 'Chấn thương thử', en: 'Test injury' },
    regions: ['ankle'],
    status: 'draft',
    review: null,
    updatedAt: '2026-12-27',
  },
  'injuries/thu/sections.json': {
    care: {
      do: ['Việc nên làm[^r4].'],
      avoid: ['Việc nên tránh[^r1].'],
      outlook: 'Thường mất vài tháng[^r4].',
    },
    symptoms: {
      redFlags: ['Không đi được[^r1].'],
      seeExpert: ['Đau kéo dài[^r1].'],
      differential: [
        {
          condition: 'Bệnh khác',
          difference: 'Đau ở chỗ khác[^r1].',
          readMore: { label: 'bệnh khác', url: 'https://example.org/benh-khac' },
        },
        { condition: 'Bệnh thứ ba', difference: 'Đau kiểu khác[^r1].' },
      ],
      typical: ['Dấu hiệu một[^r3].', 'Dấu hiệu hai[^r3].'],
      where: 'Chỗ đau nằm ở đây[^r3].',
    },
  },
});
const [bundle] = content.injuries;
if (!bundle || bundle.rehab) throw new Error('the fixture is not a short page');
const html = renderToStaticMarkup(<ShortPage bundle={bundle} sources={content.sources} />);
const [menu = '', page = ''] = html.split('</dialog>');
const all = (text: string, re: RegExp) => [...text.matchAll(re)].map((m) => m[1]);

describe('a short page (INJ-7)', () => {
  it('has the four parts in order, then the sources, then the note', () => {
    const order = Object.values(SHORT_SECTION);
    expect(all(page, /<section[^>]* aria-labelledby="([^"]+)"/g)).toEqual(order.map((s) => s.id));
    expect(all(page, /<h2[^>]*>(?:<svg.*?<\/svg>)?([^<]+)<\/h2>/g)).toEqual([
      'Đau ở đâu, lúc nào',
      'Dễ nhầm với',
      'Khi nào cần đi khám',
      'Nên làm gì, tránh gì',
      'Nguồn tham khảo',
    ]);
    expect(page.indexOf('data-testid="page-note"')).toBeGreaterThan(page.lastIndexOf('</section>'));
    expect(page.indexOf('Nên đi khám nếu')).toBeLessThan(page.indexOf('Đi khám ngay nếu'));
  });

  it('lists in "Mục lục" only what is on the page', () => {
    expect(all(menu, /<a href="#([^"]+)"/g)).toEqual(Object.values(SHORT_SECTION).map((s) => s.id));
  });

  it('lists only the sources it cites, numbered as the reader meets them', () => {
    expect(all(page, /<li id="(r\d+)"/g)).toEqual(['r3', 'r1', 'r4']);
    const numbers = [...page.matchAll(/<a href="#(r\d+)" aria-label="Nguồn (\d+)">/g)];
    expect(new Set(numbers.map((m) => `${m[1]}=${m[2]}`))).toEqual(
      new Set(['r3=1', 'r1=2', 'r4=3']),
    );
  });

  it('shows a reading link where there is one, and no number for it', () => {
    expect(all(page, /<a href="https:[^"]+"[^>]*>(Đọc thêm: [^<]+)</g)).toEqual([
      'Đọc thêm: bệnh khác',
    ]);
  });

  it('has no stage, chart, narration or empty frame', () => {
    expect(html).not.toMatch(/class="(?:stage|viewer|side)|sim-|gait|thuyết minh|<canvas|<img/);
    expect(html).not.toMatch(/<(section|div|ul|p|td)[^>]*><\/\1>(?!<div class="pointer)/);
  });
});

describe('a short page with a simulation (ADR 0021)', () => {
  const achilles = findInjury('achilles');
  if (!achilles || achilles.rehab || achilles.simulation?.model !== 'achilles-pull')
    throw new Error('Achilles is not a short page with its simulation');
  const { simulation } = achilles;
  const withSim = renderToStaticMarkup(<ShortPage bundle={achilles} sources={real.sources} />);
  const [simMenu = '', simPage = ''] = withSim.split('</dialog>');

  it('shows it above the four parts, which stay as they are, and in the menu', () => {
    const ids = Object.values(SHORT_SECTION).map((s) => s.id);
    expect(all(simPage, /<section[^>]* aria-labelledby="([^"]+)"/g)).toEqual(ids);
    expect(simPage.indexOf(`id="${SECTION.sim.id}"`)).toBeGreaterThan(-1);
    expect(simPage.indexOf(`id="${SECTION.sim.id}"`)).toBeLessThan(
      simPage.indexOf(`aria-labelledby="${ids[0]}"`),
    );
    expect(simMenu).toContain(SECTION.sim.label);
    expect(menu).not.toContain(SECTION.sim.label);
  });

  it('has no narration button before there is a narration', () => {
    expect(simPage).toContain('data-testid="sim-panel"');
    expect(simPage.includes('data-testid="tour-row"')).toBe(achilles.tour !== undefined);
  });

  it('numbers its sources first, and lists each source the page cites once', () => {
    const numbers = all(simPage, /aria-label="Nguồn (\d+|\?)"/g).map(Number);
    expect(numbers[0]).toBe(1);
    const listed = all(simPage, /<li id="(r\d+)"/g);
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.slice(0, simulation.sources.length)).toEqual(simulation.sources);
    expect([...new Set(numbers)].sort((a, b) => a - b)).toEqual(listed.map((_, i) => i + 1));
  });

  it('says that it is an illustration, and prints no pull as a number', () => {
    expect(simPage).toContain('minh họa, không phải số đo');
    for (const { peakPull } of Object.values(simulation.ways))
      expect(simPage).not.toMatch(new RegExp(peakPull.toFixed(1).replace('.', '[.,]')));
  });
});
