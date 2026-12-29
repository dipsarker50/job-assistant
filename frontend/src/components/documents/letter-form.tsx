"use client";

import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary, Job } from "@/types";

type Props = { job: Job; cvs: CvSummary[]; userName: string; onStarted: () => void };

export function LetterForm({ job, cvs, userName, onStarted }: Props) {
  const action = useAction();
  const sameCv = cvs.some((cv) => cv.id === job.cv?.id) ? job.cv?.id : undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    void action.run(async () => {
      await sendToBackend("POST", `/jobs/${job.id}/documents/letter`, values);
      onStarted();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 border-t border-line pt-4 text-sm">
      <CvSelect cvs={cvs} defaultValue={sameCv} label="Use the facts from" />
      <Field label="Your name at the end" name="name" defaultValue={userName} maxLength={100} required />
      <p className="text-muted">
        Your confirmed facts and the job post are sent to your AI provider. You can edit the letter afterwards.
      </p>
      <Button type="submit" className="justify-self-start" disabled={action.pending}>
        {action.pending ? "Starting…" : "Start writing"}
      </Button>
      <Notice error={action.error} />
    </form>
  );
}
