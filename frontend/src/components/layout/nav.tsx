"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Thumb } from "@/components/ui/thumb";

const pages = [
  { href: "/", icon: "home", name: "Home" },
  { href: "/jobs", icon: "jobs", name: "Jobs" },
  { href: "/schedules", icon: "daily", name: "Daily", more: " searches" },
  { href: "/cvs", icon: "cvs", name: "CVs" },
  { href: "/settings", icon: "settings", name: "Settings" },
] as const;

/** In the top bar. On phones, a bar at the bottom of the screen. */
export function Nav({ newJobs }: { newJobs: number }) {
  const path = usePathname();
  /** Shows the choice at once, before the server has answered. */
  const [chosen, setChosen] = useState({ href: path, from: path });
  const current = chosen.from === path ? chosen.href : path;
  const active = pages.find(({ href }) => (href === "/" ? current === "/" : current.startsWith(href)))?.href;
  return (
    <nav
      aria-label="Main"
      className="flex max-wide:fixed max-wide:inset-x-3 max-wide:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-wide:z-20 max-wide:rounded-[2rem] max-wide:bg-menu max-wide:p-1.5 max-wide:text-white max-wide:[--thumb-text:var(--color-on-menu)] max-wide:[--thumb:#fff] max-wide:[view-transition-name:site-nav] wide:relative wide:gap-0.5"
    >
      <Thumb active={active ?? ""} />
      {pages.map((page) => (
        <Link
          key={page.href}
          href={page.href}
          aria-current={page.href === active ? "page" : undefined}
          onNavigate={() => setChosen({ href: page.href, from: path })}
          className="choice max-wide:min-h-14 max-wide:flex-1 max-wide:flex-col max-wide:justify-center max-wide:gap-0.5 max-wide:px-0 max-wide:text-tiny wide:px-1.5 min-[54rem]:px-2.5 min-[63rem]:px-5"
        >
          <span className="wide:hidden">
            <Icon name={page.icon} />
          </span>
          <span>
            {page.name}
            {"more" in page && <span className="max-wide:sr-only">{page.more}</span>}
          </span>
          {page.href === "/jobs" && newJobs > 0 && (
            <span className="grid h-5.5 min-w-5.5 place-items-center rounded-pill bg-pop px-1.5 text-small leading-none font-bold text-on-pop max-wide:absolute max-wide:top-0.5 max-wide:left-[calc(50%+0.5rem)] max-wide:h-4.75 max-wide:min-w-4.75 max-wide:px-1 max-wide:text-tiny wide:ml-2">
              {newJobs > 99 ? "99+" : newJobs}
              <span className="sr-only"> new</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
