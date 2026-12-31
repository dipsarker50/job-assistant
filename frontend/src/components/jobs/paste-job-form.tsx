"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary } from "@/types";

export function PasteJobForm({ cvs }: { cvs: CvSummary[] }) {
  const router = useRouter();
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    void action.run(async () => {
      const { id } = await sendToBackend<{ id: string }>("POST", "/jobs/paste", values);
      router.push(`/jobs/${id}`);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <TextArea
        label="Job post"
        name="text"
        className="h-56 text-sm"
        minLength={50}
        maxLength={30_000}
        placeholder="Paste the whole advertisement"
        required
      />
      <CvSelect cvs={cvs} />
      <Button type="submit" className="justify-self-start" disabled={action.pending}>
        {action.pending ? "Reading…" : "Add job"}
      </Button>
      <Notice error={action.error} />
    </form>
  );
}
