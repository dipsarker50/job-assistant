import Link from "next/link";
import { LogoutButton } from "@/components/layout/logout-button";
import type { User } from "@/types";

export function Header({ user }: { user: User }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="font-semibold text-brand">
          Job Assistant
        </Link>
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hover:underline">
            Home
          </Link>
          <Link href="/jobs" className="hover:underline">
            Jobs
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
