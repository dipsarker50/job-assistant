"use client";

import Link from "next/link";
import { useState } from "react";
import { Thumb } from "@/components/ui/thumb";

export type StatusView = { view: string; name: string; count: number; href: string };

export function StatusViews({ views, current }: { views: StatusView[]; current: string }) {
  /** Shows the choice at once, before the server has answered. */
  const [chosen, setChosen] = useState({ view: current, from: current });
  const active = chosen.from === current ? chosen.view : current;
  return (
    <div className="-mx-4 overflow-x-auto px-4 py-1">
      <nav aria-label="Filter by status" className="relative flex w-max gap-1 sm:w-auto sm:flex-wrap">
        <Thumb active={active} />
        {views.map(({ view, name, count, href }) => (
          <Link
            key={view}
            href={href}
            aria-current={view === active ? "page" : undefined}
            className="choice shrink-0 whitespace-nowrap"
            onNavigate={() => setChosen({ view, from: current })}
          >
            {name}
            {count > 0 && <span className="text-sm tabular-nums opacity-75">{count}</span>}
          </Link>
        ))}
      </nav>
    </div>
  );
}
