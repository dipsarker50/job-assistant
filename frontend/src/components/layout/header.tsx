import Link from "next/link";
import { LogoutButton } from "@/components/layout/logout-button";
import { Nav } from "@/components/layout/nav";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import type { Theme } from "@/lib/theme";
import type { User } from "@/types";

export function Header({ user, newJobs, theme }: { user: User; newJobs: number; theme: Theme }) {
  return (
    <header className="flex items-center gap-2 px-4 pt-3 lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 lg:flex-col lg:items-stretch lg:gap-6 lg:overflow-y-auto lg:border-r lg:border-line lg:p-4">
      <a href="#content" className="sr-only focus:not-sr-only focus:font-medium">
        Skip to content
      </a>
      <Link href="/" className="text-lg font-bold tracking-tight lg:px-3 lg:pt-2">
        Job Assistant
      </Link>
      <Nav newJobs={newJobs} />
      <div className="ml-auto flex items-center gap-1 lg:mt-auto lg:ml-0 lg:grid lg:gap-2">
        <span className="truncate px-3 text-sm text-muted max-lg:hidden" title={user.email}>
          {user.email}
        </span>
        <LogoutButton />
        <div className="max-lg:-order-1 lg:px-1">
          <ThemeSwitch initial={theme} />
        </div>
      </div>
    </header>
  );
}
