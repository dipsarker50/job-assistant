import type { ReactNode } from "react";
import { FocusTitle } from "@/components/layout/focus-title";
import { Header } from "@/components/layout/header";
import { OfflineMessage } from "@/components/layout/offline-message";
import { SetupProgress } from "@/components/setup/setup-progress";
import { Toaster } from "@/components/ui/toast";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import { getSetup } from "@/lib/setup";
import type { JobCounts } from "@/types";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser();
  const [jobs, { cvs, missing, finished }] = await Promise.all([
    fetchFromBackend<JobCounts>("/jobs/count"),
    getSetup(),
  ]);
  return (
    <>
      <Header newJobs={jobs.new} cvs={cvs} inSetup={!finished} />
      <main id="content" className="mx-auto max-w-345 px-4 pt-1 pb-27 wide:px-10 wide:pt-2 wide:pb-12">
        <OfflineMessage />
        <SetupProgress finished={finished} missing={missing} />
        {children}
      </main>
      <FocusTitle />
      <Toaster />
    </>
  );
}
