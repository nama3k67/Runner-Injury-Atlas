import type { ReactNode } from 'react';

/**
 * One fold in a flush Card. Native <details>: it opens without JavaScript, is announced as
 * expanded or collapsed, and its content stays in the prerendered HTML. The whole row is the
 * toggle, and opening one never closes another. Its height eases (`fold` in app.css).
 */
export function Accordion({
  title,
  open,
  children,
}: {
  title: ReactNode;
  /** Open when the page loads. */
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="fold group [&+&]:border-t [&+&]:border-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-4 px-[22px] py-4 -outline-offset-4 hover:bg-panel2 max-phone:px-4 [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden
          className="ml-auto h-[9px] w-[9px] flex-none rotate-45 border-0 border-r-2 border-b-2 border-muted transition-[rotate] duration-(--motion-open) ease-(--motion-ease) group-open:-rotate-135"
        />
      </summary>
      <div className="px-[22px] pt-1 pb-[22px] max-phone:px-4">{children}</div>
    </details>
  );
}
