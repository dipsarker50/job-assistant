"use client";

import { type FormEvent, type ReactNode, useId, useState } from "react";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Shows a mistake under its field instead of in a pop-up, and goes to the first one. */
export function useFieldFrame(hint?: string) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  return {
    frame: { id, hint, error },
    control: {
      id,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined,
      onInvalid: (event: FormEvent<Control>) => {
        event.preventDefault();
        const field = event.currentTarget;
        setError(field.validationMessage);
        if (field.form?.querySelector(":is(input, select, textarea):invalid") === field) field.focus();
      },
      onInput: () => setError(null),
    },
  };
}

type Props = { id: string; label: string; hideLabel?: boolean; hint?: string; error: string | null; children: ReactNode };

export function FieldFrame({ id, label, hideLabel, hint, error, children }: Props) {
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "font-[620]"}>
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-small font-semibold text-bad">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="text-small text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
