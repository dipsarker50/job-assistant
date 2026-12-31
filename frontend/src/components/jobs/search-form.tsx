"use client";

import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { readSearchFields, SearchFields } from "@/components/jobs/search-fields";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary } from "@/types";

type Props = { cvs: CvSummary[]; onStarted: () => void; onCancel: () => void };

export function SearchForm({ cvs, onStarted, onCancel }: Props) {
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = readSearchFields(new FormData(event.currentTarget));
    void action.run(async () => {
      await sendToBackend("POST", "/searches", values);
      onStarted();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <SearchFields />
      <CvSelect cvs={cvs} />
      <p className="text-muted">A search uses your Apify and AI credit.</p>
      <Notice error={action.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" action={action} busy="Starting…">
          Search now
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
