import type { ReactNode } from "react";
import { FocusTitle } from "@/components/layout/focus-title";
import { Header } from "@/components/layout/header";
import { OfflineMessage } from "@/components/layout/offline-message";
import { Toaster } from "@/components/ui/toast";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import type { CvSummary, JobCounts } from "@/types";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser();
  const [jobs, cvs] = await Promise.all([
    fetchFromBackend<JobCounts>("/jobs/count"),
    fetchFromBackend<CvSummary[]>("/cvs"),
  ]);
  return (
    <>
      <Header newJobs={jobs.new} cvs={cvs} />
      <main id="content" className="mx-auto max-w-345 px-4 pt-1 pb-27 wide:px-10 wide:pt-2 wide:pb-12">
        <OfflineMessage />
        {children}
      </main>
      <FocusTitle />
      <Toaster />
    </>
  );
}
