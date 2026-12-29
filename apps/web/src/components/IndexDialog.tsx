import { useEffect, useRef, useState } from 'react';
import { atOnce, reducedMotion } from '../motion';
import { currentSection, SECTION } from '../sections';
import { Button } from './Button';
import { Dialog } from './Dialog';

/**
 * Open every <details> around the element with this id, so a link can land inside a closed section.
 * At once: while a fold eases open, its content is not yet where the browser has to scroll.
 */
const reveal = (id: string): HTMLElement | null => {
  const el = document.getElementById(id);
  for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) {
    const fold = d;
    atOnce(fold, () => {
      fold.open = true;
    });
  }
  return el;
};

const hashId = (hash: string) => decodeURIComponent(hash.replace(/^#/, ''));

/** Any in-page link or #hash opens the folded section it points into. */
function useRevealOnLink() {
  useEffect(() => {
    // Runs before the browser follows the link, so it scrolls to a target that is now visible.
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
      if (a) reveal(hashId(a.getAttribute('href') ?? ''));
    };
    const onHash = () => reveal(hashId(location.hash))?.scrollIntoView();
    if (location.hash) onHash();
    document.addEventListener('click', onClick);
    window.addEventListener('hashchange', onHash);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);
}

/** Focus a section once the browser has scrolled to it: its toggle, or its heading if it is open. */
const focusSection = (id: string) =>
  setTimeout(() => {
    const el = document.getElementById(id);
    const target = el?.closest('summary') ?? el;
    if (!target) return;
    if (target === el) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  });

/** Where the reader is among these sections, now. */
const sectionInView = (ids: readonly string[]) => {
  const root = document.documentElement;
  return currentSection(
    ids.flatMap((id) => {
      const el = document.getElementById(id);
      return el ? [{ id, top: el.getBoundingClientRect().top }] : [];
    }),
    {
      height: window.innerHeight,
      atEnd: window.scrollY > 0 && window.scrollY + window.innerHeight >= root.scrollHeight - 1,
      chosen: hashId(location.hash),
    },
  );
};

/**
 * Lets the browser scroll smoothly to the section it is about to follow a link to, if it is at
 * most two screens away: further, the text only rushes by.
 */
const easeScrollTo = (id: string) => {
  const top = reveal(id)?.getBoundingClientRect().top ?? 0;
  if (reducedMotion() || Math.abs(top) > 2 * window.innerHeight) return;
  const root = document.documentElement;
  root.style.scrollBehavior = 'smooth';
  // For this link only: a source number, or the next page, still jumps.
  setTimeout(() => root.style.removeProperty('scroll-behavior'), 1_000);
};

/**
 * The "Mục lục" button and the list that hangs from it (INJ-3). A direct child of <main>, so the
 * button can stay in view down to the end of the page. It floats over the page only once the page
 * has scrolled.
 */
export function IndexDialog({ sections }: { sections: readonly { id: string; label: string }[] }) {
  useRevealOnLink();
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const [current, setCurrent] = useState<string>();
  useEffect(() => {
    if (!start.current) return;
    const seen = new IntersectionObserver(([entry]) => setStuck(entry?.isIntersecting === false));
    seen.observe(start.current);
    return () => seen.disconnect();
  }, []);

  const open = () => {
    setCurrent(sectionInView(sections.map((s) => s.id)));
    dialog.current?.showModal();
  };

  return (
    <>
      <div ref={start} className="h-px" />
      {/* Wide screens: no height of its own, so the title sits beside the button, not under it. */}
      <div className="pointer-events-none sticky -top-2.5 z-10 flex h-0 items-start justify-end pt-[18px] max-phone:-top-0.5 max-phone:h-auto max-phone:pt-2.5">
        <div
          className={`pointer-events-auto rounded-xl [anchor-name:--dialog-button] ${stuck ? 'shadow-float' : ''}`}
        >
          <Button aria-haspopup="dialog" onClick={open}>
            Mục lục
          </Button>
        </div>
      </div>
      <Dialog ref={dialog} title="Trong bài này">
        <nav aria-label="Mục lục">
          {sections.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={id === current ? 'location' : undefined}
              onClick={() => {
                dialog.current?.close();
                easeScrollTo(id);
                focusSection(id);
              }}
              className={`flex items-center justify-between gap-3 rounded-lg px-3 leading-[44px] font-semibold no-underline hover:bg-panel2 aria-[current]:bg-panel2 ${id === SECTION.redFlags.id ? 'text-danger' : 'text-text'}`}
            >
              {label}
              {id === current && (
                <svg
                  viewBox="0 0 24 24"
                  width={18}
                  height={18}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="flex-none"
                  aria-hidden
                >
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              )}
            </a>
          ))}
        </nav>
      </Dialog>
    </>
  );
}
