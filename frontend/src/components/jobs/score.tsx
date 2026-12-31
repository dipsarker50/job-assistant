import type { JobSummary } from "@/types";

type Props = { job: Pick<JobSummary, "score" | "scoring">; threshold: number; large?: boolean };

/** A score out of 100, filled yellow when it reaches the user's own limit. */
export function Score({ job, threshold, large = false }: Props) {
  const box = `grid shrink-0 place-items-center rounded-control text-center ${large ? "size-20" : "size-14"}`;
  if (job.scoring === "pending" || job.score === null) {
    return (
      <span className={`${box} border border-dashed border-edge text-[0.8125rem] leading-4 text-muted`}>
        {job.scoring === "pending" ? "Scoring…" : "No score"}
      </span>
    );
  }
  const good = job.score >= threshold;
  return (
    <span className={`${box} font-bold ${large ? "text-4xl" : "text-2xl"} ${good ? "bg-mark text-on-mark" : "border border-edge"}`}>
      <span>
        {job.score}
        <span className="sr-only"> out of 100</span>
      </span>
    </span>
  );
}
