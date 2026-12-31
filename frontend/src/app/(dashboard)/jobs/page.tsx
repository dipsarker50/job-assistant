import Link from "@/components/ui/link";
import { FindJobs } from "@/components/jobs/find-jobs";
import { JobBoard } from "@/components/jobs/job-board";
import { JobFilters } from "@/components/jobs/job-filters";
import { SearchStatus } from "@/components/jobs/search-status";
import { PageMotion } from "@/components/layout/page-motion";
import { buttonStyle } from "@/components/ui/button-style";
import { fetchFromBackend } from "@/lib/server-api";
import { requireSetup } from "@/lib/setup";
import type { CvSummary, JobList, JobSearch, Schedule, Settings } from "@/types";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function JobsPage({ searchParams }: Props) {
  await requireSetup();
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(await searchParams)) {
    // The chosen job only matters to the list in the browser.
    if (typeof value === "string" && value && name !== "job") query.set(name, value);
  }
  const [jobs, searches, schedules, settings, cvs] = await Promise.all([
    fetchFromBackend<JobList>(`/jobs?${query}`),
    fetchFromBackend<JobSearch[]>("/searches"),
    fetchFromBackend<Schedule[]>("/schedules"),
    fetchFromBackend<Settings>("/settings"),
    fetchFromBackend<CvSummary[]>("/cvs"),
  ]);
  const page = Number(query.get("page") ?? 1);
  const lastPage = Math.max(1, Math.ceil(jobs.total / jobs.pageSize));
  const filtered = [...query.keys()].some((name) => name !== "page");
  // Without filters, the list shows only open jobs. Others may still exist.
  const others = jobs.total === 0 && !filtered ? (await fetchFromBackend<JobList>("/jobs?view=all")).total : 0;
  const searching = searches.some((search) => search.status === "running");
  const nextRunAt =
    schedules
      .filter((schedule) => schedule.enabled)
      .map((schedule) => schedule.nextRunAt)
      .toSorted()[0] ?? null;
  const pageLink = (target: number, name: string) => {
    const next = new URLSearchParams(query);
    next.set("page", String(target));
    return (
      <Link href={`/jobs?${next}`} className="link inline-flex min-h-11 items-center px-2">
        {name}
      </Link>
    );
  };

  return (
    <PageMotion>
      <SearchStatus
        searches={searches}
        waiting={jobs.waitingForScore}
        note={jobs.scoringNote}
        failed={jobs.failedScores}
        nextRunAt={nextRunAt}
        timezone={settings.timezone}
      />
      <h1 className="title mb-5 wide:mb-6">
        {jobs.total} {jobs.total === 1 ? "job" : "jobs"}
      </h1>
      {(jobs.total > 0 || filtered || others > 0) && <JobFilters query={Object.fromEntries(query)} />}
      {jobs.items.length > 0 ? (
        <JobBoard jobs={jobs.items} threshold={jobs.qualifyThreshold} searching={searching && page === 1}>
          <nav aria-label="Pages" className="mx-1 mt-2 flex min-h-11 items-center justify-between text-small">
            <span className="text-muted">
              Page {page} of {lastPage}
            </span>
            <span>
              {page > 1 && pageLink(page - 1, "Previous")}
              {page < lastPage && pageLink(page + 1, "Next")}
            </span>
          </nav>
        </JobBoard>
      ) : filtered || others > 0 ? (
        <section className="panel px-5 py-6 wide:px-8">
          <h2 className="heading">{filtered ? "No jobs match" : "No open jobs"}</h2>
          <p className="mt-2 mb-5 text-muted">
            {filtered ? "Try another word or view." : "You have dealt with every job in your list."}
          </p>
          <Link href="/jobs?view=all" className={buttonStyle("dark")}>
            {filtered ? "Clear filters" : "Show all jobs"}
          </Link>
        </section>
      ) : (
        <section className="panel px-5 py-6 wide:px-8">
          <h2 className="heading">{searching ? "Your first jobs are on the way" : "No jobs yet"}</h2>
          <p className="mt-2 mb-5 text-muted">
            {searching ? "They appear here when the search is finished." : "Search now, or let the app look every day."}
          </p>
          <div className="flex flex-wrap gap-3">
            {!searching && <FindJobs cvs={cvs} />}
            <Link href="/schedules" className={buttonStyle("outline")}>
              Add a daily search
            </Link>
          </div>
        </section>
      )}
    </PageMotion>
  );
}
