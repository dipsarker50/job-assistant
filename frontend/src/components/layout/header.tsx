import Link from "@/components/ui/link";
import { FindJobs } from "@/components/jobs/find-jobs";
import { Logo } from "@/components/layout/logo";
import { LogoutButton } from "@/components/layout/logout-button";
import { Nav } from "@/components/layout/nav";
import { buttonStyle } from "@/components/ui/button-style";
import type { CvSummary } from "@/types";

type Props = { newJobs: number; cvs: CvSummary[]; inSetup: boolean };

/** During the setup, only what a new user can already use. */
export function Header({ newJobs, cvs, inSetup }: Props) {
  return (
    <header className="mx-auto flex max-w-345 items-center gap-3 px-4 pt-5 pb-3 wide:px-10 min-[63rem]:gap-5 wide:pb-5">
      <a
        href="#content"
        className="absolute -top-20 left-4 z-30 rounded-field bg-button px-5 py-3 font-[640] text-on-button focus:top-3"
      >
        Skip to content
      </a>
      <div className="flex-1">
        <Link href="/" className="block w-fit">
          <Logo compact={inSetup} />
        </Link>
      </div>
      {inSetup ? (
        <nav aria-label="Main" className="-mr-3 flex items-center">
          <Link href="/start" className={buttonStyle("text")}>
            Setup
          </Link>
          <Link href="/settings" className={buttonStyle("text")}>
            Settings
          </Link>
          {/* On phones it is at the end of Settings. */}
          <div className="max-wide:hidden">
            <LogoutButton />
          </div>
        </nav>
      ) : (
        <>
          <Nav newJobs={newJobs} />
          <div className="flex justify-end wide:flex-1">
            <FindJobs cvs={cvs} variant="dark" />
          </div>
        </>
      )}
    </header>
  );
}
