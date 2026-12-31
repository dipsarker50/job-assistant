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
    <form onSubmit={submit} className="settle panel grid items-end gap-4 p-5 sm:grid-cols-2 sm:p-6">
      <h2 className="heading col-span-full">{schedule ? "Change daily search" : "New daily search"}</h2>
      <Field label="Time" name="time" type="time" defaultValue={schedule?.time ?? "09:00"} required />
      <SearchFields initial={schedule ?? NEW} />
      <CvSelect cvs={cvs} defaultValue={schedule?.cvId ?? undefined} />
      <label className="flex min-h-11 items-center gap-2.5">
        <input type="checkbox" name="email" defaultChecked={schedule?.email ?? true}  />
        Email me when there are new jobs
      </label>
      <div className="col-span-full flex gap-2">
        <Button type="submit" disabled={action.pending}>
          {action.pending ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
      <div className="col-span-full empty:hidden">
        <Notice error={action.error} />
      </div>
      <p className="col-span-full text-sm text-muted">Every run uses your Apify credit, and your AI credit for jobs that are new.</p>
    </form>
  );
}
