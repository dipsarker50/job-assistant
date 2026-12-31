"use client";

import type { KeyboardEvent } from "react";
import { Thumb } from "@/components/ui/thumb";

type Props<T extends string> = { label: string; tabs: Record<T, string>; current: T; onChange: (tab: T) => void };

export function Tabs<T extends string>({ label, tabs, current, onChange }: Props<T>) {
  const ids = Object.keys(tabs) as T[];

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = ids[(ids.indexOf(current) + step + ids.length) % ids.length]!;
    onChange(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus();
  }

  return (
    <div className="-m-1.5 overflow-x-auto p-1.5 [scrollbar-width:none]">
      <div role="tablist" aria-label={label} className="relative flex w-max gap-1.5" onKeyDown={move}>
        <Thumb active={current} />
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            data-tab={id}
            aria-selected={id === current}
            tabIndex={id === current ? 0 : -1}
            onClick={() => onChange(id)}
            className="choice"
          >
            {tabs[id]}
          </button>
        ))}
      </div>
    </div>
  );
}
