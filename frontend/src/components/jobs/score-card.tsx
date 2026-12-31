"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { Score } from "@/components/jobs/score";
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
    <section className="grid gap-4 rounded-lg border border-line bg-surface p-5 text-sm">
      <RefreshWhile active={job.scoring === "pending"} />
      <div className="flex items-center gap-3" aria-live="polite">
        <Score job={job} threshold={threshold} />
        <div>
          <h2 className="font-semibold">Match with your CV</h2>
          {job.cv && <p className="text-muted">{job.cv.name}</p>}
        </div>
      </div>
      {job.scoring === "pending" ? (
        job.scoringError && <p className="text-muted">{job.scoringError}</p>
      ) : (
        <Notice error={job.scoringError} />
      )}
      {evaluation && (
        <>
          {evaluation.failedRequirement && (
            <p className="text-danger">Missing a must-have: {evaluation.failedRequirement}</p>
          )}
          <p>{evaluation.summary}</p>
          <Points title="What fits" points={evaluation.strengths} />
          <Points title="What is missing" points={evaluation.gaps} />
        </>
      )}
      {ready.length > 0 && job.scoring !== "pending" && (
        <form onSubmit={scoreAgain} className="grid gap-3 border-t border-line pt-4">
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

function Points({ title, points }: { title: string; points: string[] }) {
  if (points.length === 0) return null;
  return (
    <div>
      <h3 className="font-medium">{title}</h3>
      <ul className="mt-1 list-disc pl-5">
        {points.map((point) => (
          <li key={point} className="break-words">
            {point}
          </li>
        ))}
      </ul>
    </div>
  );
}
