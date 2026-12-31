"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { readSearchFields, SearchFields } from "@/components/jobs/search-fields";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { showToast } from "@/components/ui/toast";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary, Schedule } from "@/types";

/** For a daily search, jobs from the past day are enough and cost the least. */
const NEW = {
  source: "linkedin",
  keyword: "",
  maxJobs: 25,
  filters: { location: "Bangladesh", remote: false, postedWithinDays: 1, jobType: "", jobLevel: "" },
} as const;

type Props = { schedule?: Schedule; cvs: CvSummary[]; onClose: () => void };

export function ScheduleForm({ schedule, cvs, onClose }: Props) {
  const router = useRouter();
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(async () => {
      const values = {
        ...readSearchFields(form),
        email: form.get("email") === "on",
        enabled: schedule?.enabled ?? true,
      };
      if (schedule) await sendToBackend("PUT", `/schedules/${schedule.id}`, values);
      else await sendToBackend("POST", "/schedules", values);
      onClose();
      showToast(schedule ? "Daily search changed." : "Daily search added.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field label="Time" name="time" type="time" defaultValue={schedule?.time ?? "09:00"} required />
      <SearchFields initial={schedule ?? NEW} />
      <CvSelect cvs={cvs} defaultValue={schedule?.cvId ?? undefined} />
      <Choice type="checkbox" name="email" defaultChecked={schedule?.email ?? true}>
        Email me when there are new jobs
      </Choice>
      <Notice error={action.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" action={action} busy="Saving…">
          Save
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
