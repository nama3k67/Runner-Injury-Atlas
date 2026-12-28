import type { Term } from '@atlas/content-schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TermPanel } from './TermPanel';

const term = (id: string, vi: string, related: string[] = []): Term => ({
  id,
  vi,
  en: `English ${id}`,
  category: 'bone',
  short: `Mô tả ngắn ${id}.`,
  body: `Giải thích thêm ${id}.`,
  related,
  injuries: { thu: { role: `Vai trò ${id}.` } },
});
const terms = new Map([term('a', 'Xương A', ['b']), term('b', 'Cơ B')].map((t) => [t.id, t]));
const render = (id: string, slug = 'thu') => {
  const t = terms.get(id);
  if (!t) throw new Error(`no term ${id}`);
  return renderToStaticMarkup(<TermPanel term={t} terms={terms} slug={slug} />);
};

describe('TermPanel', () => {
  it('says what the term has to do with the injury before the longer explanation', () => {
    const html = render('a');
    const order = [
      'Từ điển',
      'Mô tả ngắn a.',
      'Liên quan gì tới chấn thương này?',
      'Vai trò a.',
      'Giải thích thêm a.',
    ];
    const at = order.map((s) => html.indexOf(s));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((x, y) => x - y));
  });

  it('introduces the related terms with a visible label, and drops it when there are none', () => {
    expect(render('a')).toMatch(/>Xem tiếp:<.*>Cơ B</);
    expect(render('b')).not.toContain('Xem tiếp');
  });

  it('leaves out the injury block for an injury the term does not know', () => {
    expect(render('a', 'khac')).not.toContain('Liên quan gì');
  });
});
