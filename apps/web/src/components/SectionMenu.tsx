import { useEffect } from 'react';
import { SECTION } from '../sections';

/** Open every <details> around the element with this id, so a link can land inside a closed section. */
const reveal = (id: string): HTMLElement | null => {
  const el = document.getElementById(id);
  for (let d = el?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
  return el;
};

const hashId = (hash: string) => decodeURIComponent(hash.replace(/^#/, ''));

/** Sticky section menu. It also opens collapsed sections for any in-page link or #hash. */
export function SectionMenu() {
  useEffect(() => {
    // Runs before the browser follows the link, so it scrolls to a target that is now visible.
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
      const el = a ? reveal(hashId(a.getAttribute('href') ?? '')) : null;
      // A section heading: put focus on its toggle once the browser has followed the link, so the
      // keyboard carries on from there.
      const toggle = el?.closest('summary');
      if (toggle) setTimeout(() => toggle.focus({ preventScroll: true }));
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

  return (
    <nav className="toc" aria-label="Mục lục">
      {Object.values(SECTION).map(({ id, label }) => (
        <a key={id} href={`#${id}`}>
          {label}
        </a>
      ))}
    </nav>
  );
}
