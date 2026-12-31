"use client";

import { useEffect, useState } from "react";

type Toast = { text: string; undo?: () => void };

let show: (toast: Toast) => void = () => {};

/** A short message at the bottom of the screen. With `undo`, it stays longer and has an Undo button. */
export const showToast = (text: string, undo?: () => void) => show({ text, undo });

/** Must be on the page once. */
export function Toaster() {
  const [toast, setToast] = useState<Toast | null>(null);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    show = setToast;
    return () => {
      show = () => {};
    };
  }, []);

  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? 6_000 : 3_400);
    return () => clearTimeout(timer);
  }, [toast, held]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-26 z-30 grid justify-items-center">
      {toast && (
        <div
          className="settle pointer-events-auto flex max-w-105 items-center gap-4 rounded-2xl bg-toast px-5 py-4 font-[560] text-white ring-[1.5px] ring-white/25"
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
        >
          <span className="min-w-0 break-words">{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              className="press -mx-2 -my-3 min-h-11 px-3 font-bold text-pop"
              onFocus={() => setHeld(true)}
              onBlur={() => setHeld(false)}
              onClick={() => {
                setHeld(false);
                setToast(null);
                toast.undo!();
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
