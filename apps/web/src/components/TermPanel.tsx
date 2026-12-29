import type { Term } from '@atlas/content-schema';
import { useSimStore } from '../simStore';
import { Button } from './Button';
import { Inline, RichText } from './RichText';
import { toggleClass } from './ToggleGroup';

const ICON = {
  viewBox: '0 0 24 24',
  width: 20,
  height: 20,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

interface Props {
  term: Term;
  /** Terms linked to this injury, by id. */
  terms: ReadonlyMap<string, Term>;
  /** Slug of the injury whose page this is. */
  slug: string;
}

/** The structure picked on the model (docs/design/guide.md). */
export function TermPanel({ term, terms, slug }: Props) {
  const { select, openTerm } = useSimStore.getState();
  const link = term.injuries[slug];
  const related = term.related.flatMap((id) => terms.get(id) ?? []);

  return (
    <article
      className="flex min-h-60 flex-1 flex-col gap-3 text-[15px] [&_p]:m-0"
      aria-labelledby="term-panel-title"
      data-testid="term-panel"
    >
      {/* A band across the panel: below it is the dictionary, not the narration's controls. */}
      <header className="-mx-4 flex items-center gap-2 border-y border-line bg-panel2 pr-2 pl-4">
        <svg {...ICON} className="shrink-0 text-accent" aria-hidden>
          <path d="M12 6.5C10 5 7 4.5 3 4.5v13c4 0 7 .5 9 2 2-1.5 5-2 9-2v-13c-4 0-7 .5-9 2zM12 6.5v13" />
        </svg>
        <span className="mr-auto text-[14px] font-semibold text-accent">Từ điển</span>
        <Button variant="icon" aria-label="Đóng" title="Đóng" onClick={() => select(null)}>
          <svg {...ICON} className="shrink-0" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Button>
      </header>
      {/* Only the entry scrolls, so the band and its close button stay. The bar sits inside the
          panel's padding, clear of the border and the round corner. Keyed: a new term starts at the top. */}
      <div
        key={term.id}
        className="-mr-3 -mb-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-3 pb-2 [scrollbar-color:var(--line-strong)_transparent] [scrollbar-width:thin] max-phone:m-0 max-phone:overflow-visible max-phone:p-0"
      >
        <div>
          <h3 id="term-panel-title" className="m-0 text-[22px] leading-[1.3]">
            {term.vi}
          </h3>
          <p className="text-[14px] text-muted" lang="en">
            {term.en}
          </p>
        </div>
        <p>
          <Inline text={term.short} />
        </p>
        {link && (
          <div className="rounded-xl bg-panel2 px-4 py-3.5">
            <h4 className="m-0 mb-1 text-[15px] leading-[1.3] font-bold">
              Liên quan gì tới chấn thương này?
            </h4>
            <p>
              <Inline text={link.role} />
            </p>
          </div>
        )}
        <RichText text={term.body} />
        {related.length > 0 && (
          <nav className="flex flex-wrap items-center gap-1.5" aria-labelledby="term-panel-related">
            <span id="term-panel-related" className="mr-1 text-[14px] text-muted">
              Xem tiếp:
            </span>
            {related.map((r) => (
              <button
                key={r.id}
                type="button"
                className={toggleClass('default')}
                onClick={() => openTerm(r.id, r.injuries[slug]?.scene, performance.now())}
              >
                {r.vi}
              </button>
            ))}
          </nav>
        )}
      </div>
    </article>
  );
}
