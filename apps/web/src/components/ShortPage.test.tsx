import { parseContent } from '@atlas/content-schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SHORT_SECTION } from '../sections';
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
if (!bundle || bundle.simulation) throw new Error('the fixture is not a short page');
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
