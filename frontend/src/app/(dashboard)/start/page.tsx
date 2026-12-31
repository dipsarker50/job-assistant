import { FindJobs } from "@/components/jobs/find-jobs";
import { PageMotion } from "@/components/layout/page-motion";
import { SetupGuide } from "@/components/setup/setup-guide";
import { buttonStyle } from "@/components/ui/button-style";
import Link from "@/components/ui/link";
import { PageHead } from "@/components/ui/page-head";
import { requireUser } from "@/lib/server-api";
import { getSetup } from "@/lib/setup";

const STEPS = 3;

export default async function StartPage() {
  const [user, { credentials, settings, cvs, missing }] = await Promise.all([requireUser(), getSetup()]);
  return (
    <PageMotion>
      <div className="mx-auto max-w-220">
        {missing.length === 0 ? (
          <section className="mb-5 rounded-[1.75rem] bg-stage p-6 text-white wide:mb-6 wide:p-10">
            <h1 className="font-display text-title wide:text-hero">You are ready, {user.name}</h1>
            <p className="mt-4 mb-6 font-medium wide:text-name">Now find jobs that fit your CV. AI gives each one a score.</p>
            <div className="flex flex-wrap gap-3">
              <FindJobs cvs={cvs} variant="pop" />
              <Link href="/" className={buttonStyle("text", "text-white!")}>
                Go to Home
              </Link>
            </div>
          </section>
        ) : (
          <PageHead
            title="Set up your account"
            note={`Step ${STEPS - missing.length + 1} of ${STEPS}. You do this once, and then the app can find and score jobs for you.`}
          />
        )}
        <SetupGuide credentials={credentials} settings={settings} cvs={cvs} missing={missing} />
      </div>
    </PageMotion>
  );
}
