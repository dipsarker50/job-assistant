"use client";

import { type FormEvent, useState } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { PlanFields } from "@/components/jobs/plan-fields";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary, SearchPlan } from "@/types";

type Props = { cvs: CvSummary[]; onStarted: () => void; onCancel: () => void };

/** Finds jobs that fit a CV, on several websites at once. */
export function CvSearchForm({ cvs, onStarted, onCancel }: Props) {
  const action = useAction();
  const [cvId, setCvId] = useState(cvs[0]!.id);
  const [plan, setPlan] = useState<SearchPlan | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    void action.run(async () => {
      await sendToBackend("PUT", `/cvs/${cvId}/search-plan`, plan);
      await sendToBackend("POST", "/searches", { source: "cv", cvId, ...plan });
      onStarted();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <CvSelect cvs={cvs} label="CV" value={cvId} onChange={setCvId} />
      <PlanFields key={cvId} cvId={cvId} onChange={setPlan} />
      <Notice error={action.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" action={action} busy="Starting…" disabled={!plan}>
          Find jobs
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
