import type { ReactNode } from 'react';

/**
 * A long-form section that starts closed (#76). Native <details>: it opens without JavaScript,
 * is announced as expanded or collapsed, and the content stays in the prerendered HTML.
 */
export function Fold({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={className}>
      <details className="fold">
        <summary>
          <h2 id={id}>{title}</h2>
        </summary>
        {children}
      </details>
    </section>
  );
}
