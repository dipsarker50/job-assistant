import type { ReactNode } from "react";
import { Header } from "@/components/layout/header";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import { getTheme } from "@/lib/theme";
import type { JobCounts } from "@/types";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [jobs, theme] = await Promise.all([fetchFromBackend<JobCounts>("/jobs/count"), getTheme()]);
  return (
    <>
      <Header user={user} newJobs={jobs.new} theme={theme} />
      <main id="content" className="px-4 pt-6 pb-28 lg:ml-60 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </>
  );
}
