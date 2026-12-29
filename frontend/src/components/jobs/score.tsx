import type { JobSummary } from "@/types";

type Props = { job: Pick<JobSummary, "score" | "scoring">; threshold: number };

/** A score out of 100, green when it reaches the user's own limit. */
export function Score({ job, threshold }: Props) {
  if (job.scoring === "pending") return <span className="w-12 shrink-0 text-sm text-muted">Scoring…</span>;
  if (job.score === null) return <span className="w-12 shrink-0 text-sm text-muted">No score</span>;
  const color = job.score >= threshold ? "text-brand" : "text-muted";
  return (
    <span className={`w-12 shrink-0 text-2xl leading-7 font-semibold tabular-nums ${color}`}>
      {job.score}
      <span className="sr-only"> out of 100</span>
    </span>
  );
}
