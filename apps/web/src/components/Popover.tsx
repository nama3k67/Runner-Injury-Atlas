import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Button, type ButtonSize } from './Button';

/**
 * A button that shows a small panel under it (#93). Escape or a press outside closes it, and
 * Escape puts focus back on the button. The panel stays mounted while closed, so effects inside
 * it (the voice menu loading the narration manifest) run before it is first opened.
 */
export function Popover({
  label,
  title,
  size,
  className,
  children,
}: {
  /** What the button shows. */
  label: ReactNode;
  /** Accessible name, when `label` is only an icon. */
  title?: string;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={className ? `popover ${className}` : 'popover'}>
      <Button
        ref={button}
        size={size}
        aria-label={title}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
      </Button>
      <div id={id} className="popover-panel" hidden={!open}>
        {children}
      </div>
    </div>
  );
}
