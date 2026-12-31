import type { ReactNode } from "react";
import { Header } from "@/components/layout/header";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import type { JobCounts } from "@/types";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const jobs = await fetchFromBackend<JobCounts>("/jobs/count");
  return (
    <>
      <Header user={user} newJobs={jobs.new} />
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </>
  );
}
