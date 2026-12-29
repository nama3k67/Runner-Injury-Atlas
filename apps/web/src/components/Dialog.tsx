import { type ReactNode, type RefObject, useId } from 'react';
import { Button } from './Button';

/**
 * A box over the page on the native <dialog> (docs/design/guide.md). Open it with
 * `ref.current.showModal()`: the browser then handles Esc, keeps Tab inside, and gives focus back
 * to the button that opened it. It hangs from the element with `[anchor-name:--dialog-button]`.
 */
export function Dialog({
  ref,
  title,
  children,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const close = () => ref.current?.close();
  return (
    // The backdrop belongs to the dialog element; everything inside it is in the inner box.
    // biome-ignore lint/a11y/useKeyWithClickEvents: Esc is the keyboard's way out
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="hang drop-in w-[320px] max-w-[calc(100vw-32px)] overflow-auto rounded-2xl border border-line bg-panel p-0 text-text shadow-dialog backdrop:bg-transparent"
    >
      <div className="p-2.5">
        <div className="mb-1 flex items-center justify-between gap-3 pl-3">
          <h2 id={titleId} className="m-0 text-[15px] leading-[1.4] font-bold text-muted">
            {title}
          </h2>
          <Button onClick={close}>Đóng</Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
