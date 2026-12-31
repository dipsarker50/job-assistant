"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { Evidence } from "@/components/jobs/evidence";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { MovingScore } from "@/components/jobs/moving-score";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary, Job } from "@/types";

type Props = { job: Job; cvs: CvSummary[]; threshold: number };

export function ScoreCard({ job, cvs, threshold }: Props) {
  const router = useRouter();
  const action = useAction();
  const ready = cvs.filter((cv) => cv.profileConfirmedAt);
  const { evaluation } = job;

  function scoreAgain(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    void action.run(async () => {
      await sendToBackend("POST", `/jobs/${job.id}/score`, values);
      router.refresh();
    });
  }

  return (
    <section className="panel grid gap-5 p-5 sm:p-6">
      <RefreshWhile active={job.scoring === "pending"} />
      <div className="flex items-center gap-4" aria-live="polite">
        <MovingScore id={job.id} job={job} threshold={threshold} large />
        <div>
          <h2 className="heading">Match with your CV</h2>
          {job.cv && <p className="text-muted">{job.cv.name}</p>}
          {job.score !== null && (
            <p className="text-muted">
              Your good match limit is {threshold}.
            </p>
          )}
        </div>
      </div>
      {job.scoring === "pending" ? (
        job.scoringError && <p className="text-muted">{job.scoringError}</p>
      ) : (
        <Notice error={job.scoringError} />
      )}
      {evaluation && <Evidence evaluation={evaluation} />}
      {ready.length > 0 && job.scoring !== "pending" && (
        <form onSubmit={scoreAgain} className="flex flex-wrap items-end gap-3 border-t border-line pt-5">
          <CvSelect cvs={ready} defaultValue={job.cv?.id} />
          <Button type="submit" variant="secondary" disabled={action.pending}>
            Score again
          </Button>
          <Notice error={action.error} />
        </form>
      )}
    </section>
  );
}
