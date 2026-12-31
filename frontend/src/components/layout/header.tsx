import Link from "next/link";
import { LogoutButton } from "@/components/layout/logout-button";
import type { User } from "@/types";

export function Header({ user, newJobs }: { user: User; newJobs: number }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="font-semibold text-brand">
          Job Assistant
        </Link>
        <nav className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link href="/" className="hover:underline">
            Home
          </Link>
          <Link href="/jobs" className="hover:underline">
            Jobs
            {newJobs > 0 && (
              <span className="ml-1 rounded-full bg-brand px-1.5 py-0.5 text-xs text-white">
                {newJobs > 99 ? "99+" : newJobs}
                <span className="sr-only"> new</span>
              </span>
            )}
          </Link>
          <Link href="/schedules" className="hover:underline">
            Daily searches
          </Link>
          <Link href="/cvs" className="hover:underline">
            CVs
          </Link>
          <Link href="/settings" className="hover:underline">
            Settings
          </Link>
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-3 text-sm">
          <span className="truncate text-muted">{user.email}</span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
