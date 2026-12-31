import Link from "next/link";
import { ViewTransition } from "react";
import { PageMotion } from "@/components/layout/page-motion";
import { JobBoard } from "@/components/jobs/job-board";
import { FindJobs } from "@/components/jobs/find-jobs";
import { JobFilters } from "@/components/jobs/job-filters";
import { SearchProgress } from "@/components/jobs/search-progress";
import { fetchFromBackend } from "@/lib/server-api";
import type { CvSummary, JobCounts, JobList, JobSearch } from "@/types";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function JobsPage({ searchParams }: Props) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(await searchParams)) {
    if (typeof value === "string" && value) query.set(name, value);
  }
  const [jobs, searches, cvs, counts] = await Promise.all([
    fetchFromBackend<JobList>(`/jobs?${query}`),
    fetchFromBackend<JobSearch[]>("/searches"),
    fetchFromBackend<CvSummary[]>("/cvs"),
    fetchFromBackend<JobCounts>("/jobs/count"),
  ]);
  const page = Number(query.get("page") ?? 1);
  const lastPage = Math.max(1, Math.ceil(jobs.total / jobs.pageSize));
  const linkTo = (target: number) => {
    const next = new URLSearchParams(query);
    next.set("page", String(target));
    return `/jobs?${next}`;
  };

  return (
    <PageMotion>
      <FindJobs cvs={cvs} startOpen={jobs.total === 0 && searches.length === 0} />
      <SearchProgress
        searches={searches}
        waiting={jobs.waitingForScore}
        note={jobs.scoringNote}
        failed={jobs.failedScores}
      />
      <JobFilters query={Object.fromEntries(query)} counts={counts} />
      {jobs.items.length === 0 ? (
        <p className="text-muted">No jobs here yet. Search for jobs, or choose another filter.</p>
      ) : (
        <ViewTransition key={query.toString()} enter="page" exit="page" default="none">
          <div>
            <JobBoard jobs={jobs.items} threshold={jobs.qualifyThreshold} />
          </div>
        </ViewTransition>
      )}
      {lastPage > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-4">
          {page > 1 && (
            <Link href={linkTo(page - 1)} className="link">
              Previous
            </Link>
          )}
          <span className="text-muted tabular-nums">
            Page {page} of {lastPage}
          </span>
          {page < lastPage && (
            <Link href={linkTo(page + 1)} className="link">
              Next
            </Link>
          )}
        </nav>
      )}
    </PageMotion>
  );
}
