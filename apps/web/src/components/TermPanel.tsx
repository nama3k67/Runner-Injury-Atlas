import type { Term } from '@atlas/content-schema';
import { useSimStore } from '../simStore';
import { Button } from './Button';
import { Inline, RichText } from './RichText';

// Category labels from legacy v0.3.
const CATEGORY: Readonly<Record<Term['category'], string>> = {
  structure: 'Cấu trúc',
  muscle: 'Cơ',
  bone: 'Xương',
  concept: 'Khái niệm',
  test: 'Test',
};

interface Props {
  term: Term;
  /** Terms linked to this injury, by id. */
  terms: ReadonlyMap<string, Term>;
  injury: { slug: string; name: string };
}

export function TermPanel({ term, terms, injury }: Props) {
  const { select, openTerm } = useSimStore.getState();
  const link = term.injuries[injury.slug];
  const related = term.related.flatMap((id) => terms.get(id) ?? []);

  return (
    <article className="entry" aria-labelledby="term-panel-title" data-testid="term-panel">
      <Button aria-label="Bỏ chọn" onClick={() => select(null)}>
        ×
      </Button>
      <span className="entry-cat">{CATEGORY[term.category]}</span>
      <h3 id="term-panel-title">{term.vi}</h3>
      <p className="entry-en">{term.en}</p>
      <p>
        <Inline text={term.short} />
      </p>
      <RichText text={term.body} />
      {link && (
        <div className="entry-role">
          <strong>Vai trò trong {injury.name}</strong>
          <Inline text={link.role} />
        </div>
      )}
      {related.length > 0 && (
        <nav className="entry-related" aria-label="Thuật ngữ liên quan">
          {related.map((r) => (
            <Button key={r.id} onClick={() => openTerm(r.id, r.injuries[injury.slug]?.scene)}>
              {r.vi}
            </Button>
          ))}
        </nav>
      )}
    </article>
  );
}
