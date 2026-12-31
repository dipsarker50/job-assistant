"use client";

import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary } from "@/types";

type Props = { cvs: CvSummary[]; onAdded: (id: string) => void; onCancel: () => void };

export function PasteJobForm({ cvs, onAdded, onCancel }: Props) {
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    void action.run(async () => {
      const { id } = await sendToBackend<{ id: string }>("POST", "/jobs/paste", values);
      onAdded(id);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <TextArea
        label="Job post"
        name="text"
        className="h-56"
        minLength={50}
        maxLength={30_000}
        placeholder="Paste the whole advertisement"
        required
      />
      <CvSelect cvs={cvs} />
      <p className="text-muted">AI reads the post and scores it. This uses your AI credit.</p>
      <Notice error={action.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" action={action} busy="Reading…">
          Add job
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
