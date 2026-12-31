"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { CvSelect } from "@/components/jobs/cv-select";
import { readSearchFields, SearchFields } from "@/components/jobs/search-fields";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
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
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-lg border border-line bg-surface p-5">
      <h2 className="font-semibold">{schedule ? "Change daily search" : "New daily search"}</h2>
      <Field label="Time" name="time" type="time" defaultValue={schedule?.time ?? "09:00"} required />
      <SearchFields initial={schedule ?? NEW} />
      <CvSelect cvs={cvs} defaultValue={schedule?.cvId ?? undefined} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="email" defaultChecked={schedule?.email ?? true} className="accent-brand" />
        Email me when there are new jobs
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={action.pending}>
          {action.pending ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
      <Notice error={action.error} />
      <p className="text-sm text-muted">Every run uses your Apify credit, and your AI credit for jobs that are new.</p>
    </form>
  );
}
