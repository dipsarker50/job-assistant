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

/** A column beside the page. On phones, a bar at the bottom of the screen. */
export function Nav({ newJobs }: { newJobs: number }) {
  const path = usePathname();
  /** Shows the choice at once, before the server has answered. */
  const [chosen, setChosen] = useState({ href: path, from: path });
  const current = chosen.from === path ? chosen.href : path;
  const active = pages.find(({ href }) => (href === "/" ? current === "/" : current.startsWith(href)))?.href;
  return (
    <nav
      aria-label="Main"
      className="grid gap-1 max-lg:[view-transition-name:site-nav] lg:relative max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:grid-cols-5 max-lg:border-t max-lg:border-line max-lg:bg-surface max-lg:p-1.5 max-lg:pb-[max(0.375rem,env(safe-area-inset-bottom))]"
    >
      <Thumb active={active ?? ""} />
      {pages.map((page) => (
        <Link
          key={page.href}
          href={page.href}
          aria-current={page.href === active ? "page" : undefined}
          onNavigate={() => setChosen({ href: page.href, from: path })}
          className="choice gap-3 max-lg:min-h-12 max-lg:flex-col max-lg:justify-center max-lg:gap-0 max-lg:px-0 max-lg:text-[0.8125rem] max-lg:leading-5"
        >
          <Icon name={page.icon} />
          <span>
            {page.name}
            {"more" in page && <span className="max-lg:sr-only">{page.more}</span>}
          </span>
          {page.href === "/jobs" && newJobs > 0 && (
            <span className="rounded bg-mark px-1.5 text-[0.8125rem] leading-5 font-semibold text-on-mark tabular-nums max-lg:absolute max-lg:top-0 max-lg:left-1/2 max-lg:ml-2.5 lg:ml-auto">
              {newJobs > 99 ? "99+" : newJobs}
              <span className="sr-only"> new</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
