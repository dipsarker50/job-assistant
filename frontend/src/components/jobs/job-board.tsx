"use client";

import Link from "next/link";
import { useState } from "react";
import { Evidence } from "@/components/jobs/evidence";
import { MovingScore } from "@/components/jobs/moving-score";
import { Score } from "@/components/jobs/score";
import { Reveal } from "@/components/ui/reveal";
import { formatDate, sourceNames, statusNames } from "@/lib/jobs";
import type { JobSummary } from "@/types";

/** The list of jobs, with the reasons for the chosen one's score beside it (below it on small screens). */
export function JobBoard({ jobs, threshold }: { jobs: JobSummary[]; threshold: number }) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const shown = jobs.find((job) => job.id === chosenId) ?? jobs[0]!;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_25rem]">
      <ul className="panel divide-y divide-line overflow-hidden">
        {jobs.map((job) => (
          <li key={job.id} className={`transition-colors duration-200 ${job.id === shown.id ? "xl:bg-sunken/60" : ""}`}>
            <div className="flex gap-4 p-4">
              <button
                type="button"
                title="Show why"
                aria-expanded={job.id === chosenId}
                className="press self-start rounded-control hover:scale-105"
                onClick={() => setChosenId(job.id === chosenId ? null : job.id)}
              >
                <MovingScore id={job.id} job={job} threshold={threshold} />
                <span className="sr-only">Show why for {job.title}</span>
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <Link
                    href={`/jobs/${job.id}`}
                    transitionTypes={["nav-forward"]}
                    className="link min-w-0 text-[1.0625rem] font-semibold break-words"
                  >
                    {job.title}
                  </Link>
                  {!job.seenAt && <span className="text-sm font-semibold text-good">New</span>}
                  {job.status !== "open" && <span className="text-sm font-semibold">{statusNames[job.status]}</span>}
                </div>
                <p className="break-words">
                  {job.company}, {job.location}
                </p>
                <Facts job={job} />
                {job.evaluation?.failedRequirement && job.id !== chosenId && (
                  <p className="mt-1 text-sm break-words text-danger">
                    Missing a must-have: {job.evaluation.failedRequirement}
                  </p>
                )}
              </div>
            </div>
            <div className="xl:hidden">
              <Reveal open={job.id === chosenId}>
                <div className="border-t border-line p-4">
                  <Reasons job={job} />
                </div>
              </Reveal>
            </div>
          </li>
        ))}
      </ul>
      <section
        aria-live="polite"
        className="panel sticky top-10 max-h-[calc(100dvh-5rem)] overflow-y-auto p-6 max-xl:hidden"
      >
        <div key={shown.id} className="settle">
          <div className="mb-5 flex items-center gap-4">
            <Score job={shown} threshold={threshold} large />
            <div className="min-w-0">
              <h2 className="heading break-words">{shown.title}</h2>
              <p className="break-words text-muted">{shown.company}</p>
            </div>
          </div>
          <Reasons job={shown} />
        </div>
        <Link
          href={`/jobs/${shown.id}`}
          transitionTypes={["nav-forward"]}
          className="press mt-6 grid min-h-11 place-items-center rounded-control bg-action px-4 font-semibold text-on-action hover:bg-action-hover"
        >
          Open this job
        </Link>
      </section>
    </div>
  );
}

function Facts({ job }: { job: JobSummary }) {
  const facts = [
    sourceNames[job.source],
    job.salary,
    job.postedAt && `Posted ${formatDate(job.postedAt)}`,
    job.deadline && `Apply before ${formatDate(job.deadline)}`,
  ].filter(Boolean);
  return (
    <ul className="mt-1 flex flex-wrap gap-x-4 text-sm text-muted">
      {facts.map((fact) => (
        <li key={fact} className="break-words">
          {fact}
        </li>
      ))}
    </ul>
  );
}

function Reasons({ job }: { job: JobSummary }) {
  if (job.evaluation) return <Evidence evaluation={job.evaluation} stacked />;
  return (
    <p className="text-muted">
      {job.scoring === "pending"
        ? "The reasons appear here after scoring."
        : "There is no score yet. Open the job to see why."}
    </p>
  );
}
