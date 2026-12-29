import Link from "next/link";
import { Score } from "@/components/jobs/score";
import { formatDate, sourceNames, statusNames } from "@/lib/jobs";
import type { JobSummary } from "@/types";

export function JobRow({ job, threshold }: { job: JobSummary; threshold: number }) {
  const facts = [
    sourceNames[job.source],
    job.salary,
    job.postedAt && `Posted ${formatDate(job.postedAt)}`,
    job.deadline && `Apply before ${formatDate(job.deadline)}`,
  ].filter(Boolean);
  return (
    <li className="flex gap-4 p-4">
      <Score job={job} threshold={threshold} />
      <div className="min-w-0 flex-1">
        <Link href={`/jobs/${job.id}`} className="font-medium break-words text-brand underline">
          {job.title}
        </Link>
        {!job.seenAt && <span className="ml-2 text-sm font-medium">New</span>}
        <p className="break-words">
          {job.company}, {job.location}
        </p>
        <p className="mt-1 text-sm break-words text-muted">{facts.join(" · ")}</p>
        {job.evaluation?.failedRequirement && (
          <p className="mt-1 text-sm text-danger">Missing a must-have: {job.evaluation.failedRequirement}</p>
        )}
      </div>
      {job.status !== "open" && <span className="text-sm text-muted">{statusNames[job.status]}</span>}
    </li>
  );
}
