"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { readSearchFields, SearchFields } from "@/components/jobs/search-fields";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary } from "@/types";

export function SearchForm({ cvs }: { cvs: CvSummary[] }) {
  const router = useRouter();
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = readSearchFields(new FormData(event.currentTarget));
    void action.run(async () => {
      await sendToBackend("POST", "/searches", values);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <SearchFields />
      <CvSelect cvs={cvs} />
      <Button type="submit" disabled={action.pending}>
        {action.pending ? "Starting…" : "Search"}
      </Button>
      <Notice error={action.error} />
      <p className="text-sm text-muted">Uses your Apify credit for the search and your AI credit for the scores.</p>
    </form>
  );
}
