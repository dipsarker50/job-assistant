"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Job } from "@/types";

export function JobNotes({ job }: { job: Job }) {
  const action = useAction();
  const [notes, setNotes] = useState(job.notes);
  const [saved, setSaved] = useState(job.notes);

  const save = () =>
    action.run(async () => {
      await sendToBackend("PUT", `/jobs/${job.id}`, { notes });
      setSaved(notes);
      return "Saved.";
    });

  return (
    <section className="grid gap-3">
      <TextArea
        label="Your notes"
        className="text-sm"
        rows={4}
        maxLength={10_000}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
      />
      <Button variant="secondary" disabled={notes === saved || action.pending} onClick={save}>
        Save notes
      </Button>
      <Notice error={action.error} success={notes === saved ? action.success : null} />
    </section>
  );
}
