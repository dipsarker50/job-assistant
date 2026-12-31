import type { ReactNode } from "react";
import { MatchBar } from "@/components/jobs/match-bar";
import { Count } from "@/components/ui/count";
import { Icon } from "@/components/ui/icon";
import { langOf } from "@/lib/jobs";
import { isGoodMatch } from "@/lib/next-step";
import type { JobSummary } from "@/types";

type Props = { job: Pick<JobSummary, "score" | "scoring" | "evaluation">; threshold: number };

/** The score, and what the job asks for beside what the CV says. */
export function WhyScore({ job, threshold }: Props) {
  if (job.scoring === "pending" || job.score === null) {
    return (
      <div className="mt-6">
        <p className="mb-3 heading">{job.scoring === "pending" ? "Scoring…" : "No score"}</p>
        <MatchBar score={null} />
        <p className="mt-4 text-muted">
          {job.scoring === "pending"
            ? "AI is checking this job with your CV. The reasons appear here."
            : "AI could not score this job."}
        </p>
      </div>
    );
  }
  const good = isGoodMatch(job.score, threshold);
  const { evaluation } = job;
  return (
    <div className="mt-6">
      <div className="mb-3 flex items-end gap-4">
        <span className={`font-display text-score ${good ? "text-accent" : "text-muted"}`}>
          <Count value={job.score} />
        </span>
        <p className="leading-[1.3]">
          <strong className="font-[690]">{good ? "Good match" : "Low match"}</strong>
          <br />
          <span className="text-muted">Your limit is {threshold}</span>
        </p>
      </div>
      <MatchBar score={job.score} low={!good} />
      {evaluation && (
        <>
          <p lang={langOf(evaluation.summary)} className="mt-4 break-words">
            {evaluation.summary}
          </p>
          <table className="mt-5 w-full max-wide:text-small">
            <thead>
              <tr className="text-left text-small text-muted">
                <th className="pr-3 pb-1.5 font-[560]">The job asks for</th>
                <th className="pb-1.5 font-[560]">Your CV says</th>
              </tr>
            </thead>
            <tbody>
              {evaluation.strengths.map((point) => (
                <Row key={point} asked={point}>
                  <span className="flex gap-2 whitespace-nowrap">
                    <Icon name="check" size={21} className="mt-0.5 text-accent" />
                    In your CV
                  </span>
                </Row>
              ))}
              {evaluation.failedRequirement && (
                <Row asked={`${evaluation.failedRequirement} (must-have)`}>
                  <Missing />
                </Row>
              )}
              {evaluation.gaps
                .filter((point) => point !== evaluation.failedRequirement)
                .map((point) => (
                  <Row key={point} asked={point}>
                    <Missing />
                  </Row>
                ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

function Row({ asked, children }: { asked: string; children: ReactNode }) {
  return (
    <tr className="border-t-[1.5px] border-line align-top">
      <td className="py-3 pr-4 font-[640] break-words [overflow-wrap:anywhere]">{asked}</td>
      <td className="w-[1%] py-3 wide:w-[42%]">{children}</td>
    </tr>
  );
}

function Missing() {
  return (
    <span className="-my-0.5 -ml-1.5 inline-flex gap-2 rounded-[0.5625rem] bg-pop py-0.5 pr-3 pl-1.5 font-[620] whitespace-nowrap text-on-pop">
      <Icon name="cross" size={21} className="mt-0.5" />
      Not in your CV
    </span>
  );
}
