"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { PlanFields } from "@/components/jobs/plan-fields";
import { readSearchFields, SearchFields } from "@/components/jobs/search-fields";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { Field } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { Notice } from "@/components/ui/notice";
import { showToast } from "@/components/ui/toast";
import { getFromBackend, sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary, Schedule, SearchPlan, SearchPlanChoices } from "@/types";

/** For a daily search, jobs from the past day are enough and cost the least. */
const NEW = {
  source: "linkedin",
  keyword: "",
  maxJobs: 25,
  filters: { location: "Bangladesh", remote: false, postedWithinDays: 1, jobType: "", jobLevel: "" },
} as const;

const tabs = { cv: "From my CV", title: "One job title" };

type Props = { schedule?: Schedule; cvs: CvSummary[]; onClose: () => void };

export function ScheduleForm({ schedule, cvs, onClose }: Props) {
  const router = useRouter();
  const action = useAction();
  const [kind, setKind] = useState<keyof typeof tabs>(schedule && schedule.source !== "cv" ? "title" : "cv");
  const [cvId, setCvId] = useState(cvs.find((cv) => cv.id === schedule?.cvId)?.id ?? cvs[0]!.id);
  const [plan, setPlan] = useState<SearchPlan | null>(null);
  const saved = schedule?.source === "cv" && schedule.cvId === cvId ? schedule.filters : undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(async () => {
      const values = {
        ...(kind === "cv" ? { source: "cv", time: form.get("time"), ...plan } : readSearchFields(form)),
        cvId,
        email: form.get("email") === "on",
        enabled: schedule?.enabled ?? true,
      };
      if (schedule) await sendToBackend("PUT", `/schedules/${schedule.id}`, values);
      else await sendToBackend("POST", "/schedules", values);
      // Titles that were chosen here first are also ready in Find jobs.
      if (kind === "cv" && !(await getFromBackend<SearchPlanChoices>(`/cvs/${cvId}/search-plan`)).plan) {
        await sendToBackend("PUT", `/cvs/${cvId}/search-plan`, plan);
      }
      onClose();
      showToast(schedule ? "Daily search changed." : "Daily search added.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field label="Time" name="time" type="time" defaultValue={schedule?.time ?? "09:00"} required />
      <Tabs label="What to search for" tabs={tabs} current={kind} onChange={setKind} />
      {kind === "cv" ? (
        <>
          <CvSelect cvs={cvs} label="CV" value={cvId} onChange={setCvId} />
          <PlanFields key={cvId} cvId={cvId} daily initial={saved} onChange={setPlan} />
        </>
      ) : (
        <>
          <SearchFields initial={schedule && schedule.source !== "cv" ? schedule : NEW} />
          <CvSelect cvs={cvs} value={cvId} onChange={setCvId} />
        </>
      )}
      <Choice type="checkbox" name="email" defaultChecked={schedule?.email ?? true}>
        Email me new jobs that are a good match
      </Choice>
      <Notice error={action.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" action={action} busy="Saving…" disabled={kind === "cv" && !plan}>
          Save
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
