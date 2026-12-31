import Link from "next/link";
import { FindJobs } from "@/components/jobs/find-jobs";
import { JobFilters } from "@/components/jobs/job-filters";
import { JobRow } from "@/components/jobs/job-row";
import { SearchProgress } from "@/components/jobs/search-progress";
import { fetchFromBackend } from "@/lib/server-api";
import type { CvSummary, JobList, JobSearch } from "@/types";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function JobsPage({ searchParams }: Props) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(await searchParams)) {
    if (typeof value === "string" && value) query.set(name, value);
  }
  const [jobs, searches, cvs] = await Promise.all([
    fetchFromBackend<JobList>(`/jobs?${query}`),
    fetchFromBackend<JobSearch[]>("/searches"),
    fetchFromBackend<CvSummary[]>("/cvs"),
  ]);
  const page = Number(query.get("page") ?? 1);
  const lastPage = Math.max(1, Math.ceil(jobs.total / jobs.pageSize));
  const linkTo = (target: number) => {
    const next = new URLSearchParams(query);
    next.set("page", String(target));
    return `/jobs?${next}`;
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <section className="min-w-0">
        <h1 className="text-2xl font-semibold">Jobs</h1>
        <JobFilters query={Object.fromEntries(query)} />
        {jobs.items.length === 0 ? (
          <p className="mt-6 text-muted">No jobs here yet. Search for jobs, or choose another filter.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
            {jobs.items.map((job) => (
              <JobRow key={job.id} job={job} threshold={jobs.qualifyThreshold} />
            ))}
          </ul>
        )}
        {lastPage > 1 && (
          <nav aria-label="Pages" className="mt-4 flex items-center gap-4 text-sm">
            {page > 1 && (
              <Link href={linkTo(page - 1)} className="text-brand underline">
                Previous
              </Link>
            )}
            <span className="text-muted">
              Page {page} of {lastPage}
            </span>
            {page < lastPage && (
              <Link href={linkTo(page + 1)} className="text-brand underline">
                Next
              </Link>
            )}
          </nav>
        )}
      </section>
      <aside className="grid content-start gap-6 max-lg:order-first">
        <FindJobs cvs={cvs} />
        <SearchProgress searches={searches} waiting={jobs.waitingForScore} note={jobs.scoringNote} failed={jobs.failedScores} />
      </aside>
    </div>
  );
}
