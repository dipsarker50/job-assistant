"use client";

import { type MouseEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

type Props = { open: boolean; title: string; onClose: () => void; children: ReactNode };

/** A window over the page. Closes with Esc, or with a click outside while nothing was typed in it. */
export function Dialog({ open, title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const typed = useRef(false);
  const pressedOutside = useRef(false);
  /** The content stays until the window has faded out. Then its forms are forgotten. */
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) {
      typed.current = false;
      const from = document.activeElement?.getBoundingClientRect();
      dialog.showModal();
      if (from) {
        // Layout sizes, because the window is still small when it starts to grow.
        const left = (innerWidth - dialog.offsetWidth) / 2;
        const top = (innerHeight - dialog.offsetHeight) / 2;
        dialog.style.transformOrigin = `${from.x + from.width / 2 - left}px ${from.y + from.height / 2 - top}px`;
      }
    } else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setPresent(false), 200);
    return () => clearTimeout(timer);
  }, [open]);

  const isOutside = ({ clientX: x, clientY: y }: MouseEvent) => {
    const box = ref.current!.getBoundingClientRect();
    return x < box.left || x > box.right || y < box.top || y > box.bottom;
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="window"
      onCancel={(event) => {
        // Closing a file picker inside the window sends this too.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => event.target === event.currentTarget && open && onClose()}
      onInput={() => (typed.current = true)}
      onMouseDown={(event) => (pressedOutside.current = event.target === ref.current && isOutside(event))}
      onClick={(event) => {
        // An Enter key counts as a click at 0,0, so the press must have started outside too.
        if (pressedOutside.current && isOutside(event) && !typed.current) onClose();
        pressedOutside.current = false;
      }}
    >
      {present && (
        <div className="grid gap-4 p-6">
          <h2 id={titleId} className="heading break-words">
            {title}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  );
}

type ConfirmProps = Omit<Props, "children"> & {
  /** What the button does, for example "Delete". */
  confirm: string;
  busy: string;
  action: { pending: boolean; error: string | null };
  onConfirm: () => void;
  children: ReactNode;
};

/** Asks before something is deleted. */
export function ConfirmDialog({ confirm, busy, action, onConfirm, children, ...props }: ConfirmProps) {
  return (
    <Dialog {...props}>
      <div className="break-words">{children}</div>
      <Notice error={action.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="danger" action={action} busy={busy} onClick={onConfirm}>
          {confirm}
        </Button>
        <Button type="button" variant="outline" onClick={props.onClose}>
          Cancel
        </Button>
      </div>
    </Dialog>
  );
}
