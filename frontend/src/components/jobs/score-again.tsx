"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary, Job } from "@/types";

/** With one CV it starts at once. With more, the user first chooses which one. */
export function ScoreAgain({ job, cvs }: { job: Job; cvs: CvSummary[] }) {
  const router = useRouter();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const pending = job.scoring === "pending";

  const score = (cvId: string) =>
    action.run(async () => {
      await sendToBackend("POST", `/jobs/${job.id}/score`, { cvId });
      setOpen(false);
      router.refresh();
    });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void score(String(new FormData(event.currentTarget).get("cvId")));
  }

  if (pending) return <RefreshWhile active />;
  if (cvs.length === 0) return null;
  return (
    <div className="mt-5">
      {!open && <Notice error={action.error} />}
      <Button
        variant="text"
        className="-mb-3 -ml-3"
        action={open ? undefined : action}
        busy="Starting…"
        onClick={() => (cvs.length === 1 ? score(cvs[0]!.id) : setOpen(true))}
      >
        Score again
      </Button>
      <Dialog open={open} title="Score again" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="grid gap-4">
          <CvSelect cvs={cvs} defaultValue={job.cv?.id} />
          <p className="text-muted">This uses your AI credit.</p>
          <Notice error={action.error} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" action={action} busy="Starting…">
              Score again
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
