"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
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
    });

  return (
    <Section title="Your notes">
      <div className="grid justify-items-start gap-3 *:w-full">
        <TextArea
          label="Your notes"
          hideLabel
          placeholder="Names, questions, next steps"
          rows={4}
          maxLength={10_000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
        <Notice error={action.error} />
        <Button variant="outline" className="wide:w-auto!" action={action} busy="Saving…" done="Saved" disabled={notes === saved} onClick={save}>
          Save notes
        </Button>
      </div>
    </Section>
  );
}
