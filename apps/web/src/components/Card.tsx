import type { HTMLAttributes } from 'react';

/** A content card (docs/design/guide.md): no shadow, never inside another card. */
export function Card({
  as: Tag = 'div',
  flush = false,
  ...props
}: Omit<HTMLAttributes<HTMLElement>, 'className'> & {
  as?: 'div' | 'section' | 'figure';
  /** No padding: the content (a table, folds) runs to the edge. */
  flush?: boolean;
}) {
  return (
    <Tag
      {...props}
      className={`m-0 rounded-2xl border border-line bg-panel ${
        flush ? 'overflow-hidden' : 'px-[22px] py-5 max-phone:px-4'
      }`}
    />
  );
}
