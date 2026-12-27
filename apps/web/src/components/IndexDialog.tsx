import { useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import { Dialog } from './Dialog';

/** Open every <details> around the element with this id, so a link can land inside a closed section. */
const reveal = (id: string): HTMLElement | null => {
  const el = document.getElementById(id);
  for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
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

/**
 * The "Mục lục" button and its dialog (INJ-3). A direct child of <main>, so the button can stay
 * in view down to the end of the page. It floats over the page only once the page has scrolled.
 */
export function IndexDialog({ sections }: { sections: readonly { id: string; label: string }[] }) {
  useRevealOnLink();
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!start.current) return;
    const seen = new IntersectionObserver(([entry]) => setStuck(entry?.isIntersecting === false));
    seen.observe(start.current);
    return () => seen.disconnect();
  }, []);

  return (
    <>
      <div ref={start} className="h-px" />
      {/* Wide screens: no height of its own, so the title sits beside the button, not under it. */}
      <div className="pointer-events-none sticky -top-2.5 z-10 flex h-0 items-start justify-end pt-[18px] max-phone:-top-0.5 max-phone:h-auto max-phone:pt-2.5">
        <div className={`pointer-events-auto rounded-xl ${stuck ? 'shadow-float' : ''}`}>
          <Button aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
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
              onClick={() => {
                dialog.current?.close();
                focusSection(id);
              }}
              className="block rounded-lg px-3 leading-[44px] font-semibold text-text no-underline hover:bg-panel2"
            >
              {label}
            </a>
          ))}
        </nav>
      </Dialog>
    </>
  );
}
