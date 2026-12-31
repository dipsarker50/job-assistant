"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { JobCard, LoadingJobCard } from "@/components/jobs/job-card";
import { JobSteps } from "@/components/jobs/job-steps";
import { NextAction } from "@/components/jobs/next-action";
import { WhyScore } from "@/components/jobs/why-score";
import Link from "@/components/ui/link";
import { buttonStyle } from "@/components/ui/button-style";
import { rememberOpening } from "@/lib/back-to-jobs";
import { langOf } from "@/lib/jobs";
import { jobSteps } from "@/lib/next-step";
import type { ListedJob } from "@/types";

type Props = { jobs: ListedJob[]; threshold: number; searching: boolean; children: ReactNode };

/** The cards, with the chosen job beside them. On a phone there are only cards, and a tap opens the job. */
export function JobBoard({ jobs, threshold, searching, children }: Props) {
  // In the address, so that the same job is chosen after going back.
  const chosen = useSearchParams().get("job");
  const shown = jobs.find((job) => job.id === chosen) ?? jobs[0]!;

  function choose(event: { preventDefault: () => void }, id: string) {
    if (!matchMedia("(min-width: 51.25rem)").matches) return rememberOpening(`/jobs/${id}`);
    event.preventDefault();
    const address = new URL(location.href);
    address.searchParams.set("job", id);
    history.replaceState(null, "", address);
  }

  const cards = jobs.map((job) => (
    <li key={job.id} className="settle">
      <JobCard
        job={job}
        threshold={threshold}
        href={`/jobs/${job.id}`}
        selected={job.id === shown.id}
        onNavigate={(event) => choose(event, job.id)}
      />
    </li>
  ));
  if (searching) {
    cards.splice(
      2,
      0,
      <li key="loading">
        <LoadingJobCard />
      </li>,
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 wide:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
      <div>
        <ul aria-label="Jobs" aria-busy={searching} className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {cards}
        </ul>
        {children}
      </div>
      <section aria-label="Quick look" className="panel sticky top-4 min-w-0 px-8 py-6 max-wide:hidden">
        <div className="mb-6 flex items-start justify-between gap-5">
          <div className="min-w-0">
            <h2 lang={langOf(shown.title)} className="font-display text-title break-words">
              {shown.title}
            </h2>
            <JobPlace job={shown} />
          </div>
          <Link
            href={`/jobs/${shown.id}`}
            onNavigate={() => rememberOpening(`/jobs/${shown.id}`)}
            className={buttonStyle("outline")}
          >
            Open this job
          </Link>
        </div>
        <JobSteps steps={jobSteps(shown, shown.cvDocument, threshold)} />
        <WhyScore job={shown} threshold={threshold} />
        <div className="mt-6 empty:hidden">
          <NextAction job={shown} threshold={threshold} />
        </div>
      </section>
    </div>
  );
}

export function JobPlace({ job }: { job: Pick<ListedJob, "company" | "location" | "employmentType"> }) {
  return (
    <p className="mt-2 break-words text-muted">
      <span lang={langOf(job.company)}>
        {job.company}, {job.location}.
      </span>{" "}
      {job.employmentType && <span className="whitespace-nowrap">{job.employmentType}.</span>}
    </p>
  );
}
