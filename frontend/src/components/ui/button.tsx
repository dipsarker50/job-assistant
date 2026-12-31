"use client";

import { type ComponentProps, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type ButtonVariant, buttonStyle } from "@/components/ui/button-style";
import { Icon } from "@/components/ui/icon";

type Props = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  /** The action it starts. The button then shows the progress and the result by itself. */
  action?: { pending: boolean; error: string | null };
  busy?: string;
  done?: string;
};

/** Several buttons can share one action. Only the pressed one shows its progress. */
let pressed: HTMLButtonElement | null = null;

export function Button({ variant, className, action, busy, done, disabled, children, onClick, ...props }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState<"busy" | "done" | null>(null);
  const [width, setWidth] = useState<number>();
  const pending = action?.pending ?? false;
  const failed = Boolean(action?.error);

  useLayoutEffect(() => {
    if (pending) {
      if (pressed !== ref.current) return;
      setWidth(ref.current!.offsetWidth);
      setShown("busy");
    } else setShown((now) => (now === "busy" && done && !failed ? "done" : null));
  }, [pending, failed, done]);

  useEffect(() => {
    if (shown !== "done") return;
    const timer = setTimeout(() => setShown(null), 1_600);
    return () => clearTimeout(timer);
  }, [shown]);

  return (
    <button
      ref={ref}
      className={buttonStyle(variant, className)}
      style={shown ? { minWidth: width } : undefined}
      // A busy button stays enabled, so that it keeps the focus.
      disabled={shown === "busy" ? false : disabled || pending}
      aria-busy={shown === "busy" || undefined}
      onClick={(event) => {
        if (shown === "busy") return event.preventDefault();
        pressed = event.currentTarget;
        onClick?.(event);
      }}
      {...props}
    >
      {shown === "busy" && <Icon name="busy" size={20} />}
      {shown === "done" && <Icon name="check" size={20} />}
      {shown === "busy" ? (busy ?? children) : shown === "done" ? done : children}
    </button>
  );
}
