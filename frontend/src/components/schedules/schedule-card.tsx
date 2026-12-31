"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { describeSearch } from "@/components/jobs/search-progress";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { sourceNames } from "@/lib/jobs";
import { useAction } from "@/lib/use-action";
import type { Schedule } from "@/types";

type Props = { schedule: Schedule; timezone: string; onEdit?: () => void };

export function ScheduleCard({ schedule, timezone, onEdit }: Props) {
  const router = useRouter();
  const action = useAction();
  const [confirming, setConfirming] = useState(false);
  const [last] = schedule.searches;
  const path = `/schedules/${schedule.id}`;
  const formatTime = (moment: string) =>
    new Date(moment).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: timezone });
  const send = (method: "PUT" | "POST" | "DELETE", to: string, body?: object) =>
    action.run(async () => {
      await sendToBackend(method, to, body);
      router.refresh();
    });

  return (
    <article className="panel grid gap-x-6 gap-y-4 p-5 sm:grid-cols-[7rem_minmax(0,1fr)] sm:p-6">
      <p aria-hidden="true" className={`text-4xl leading-none font-bold ${schedule.enabled ? "" : "text-muted"}`}>
        {schedule.time}
      </p>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="heading break-words">{schedule.keyword}</h2>
          <p className="text-muted">
            {sourceNames[schedule.source]}, every day at {schedule.time}, up to {schedule.maxJobs} jobs
          </p>
        </div>
        <label className="flex min-h-8 cursor-pointer items-center gap-2 font-medium">
          <input
            type="checkbox"
            className="switch"
            
            checked={schedule.enabled}
            disabled={action.pending}
            onChange={(event) => send("PUT", `${path}/enabled`, { enabled: event.target.checked })}
          />
          On
        </label>
      </div>
      <div aria-live="polite" className="sm:col-start-2">
        <p>{schedule.enabled ? `Next: ${formatTime(schedule.nextRunAt)}` : "Switched off"}</p>
        {last && (
          <p className={last.status === "failed" ? "text-danger" : "text-muted"}>
            Last, {formatTime(last.createdAt)}: {describeSearch(last)}
          </p>
        )}
        {schedule.error && <p className="text-danger">The last run could not start: {schedule.error}</p>}
      </div>
      <div className="flex flex-wrap gap-2 sm:col-start-2">
        <Button
          variant="secondary"
          disabled={action.pending || last?.status === "running"}
          onClick={() => send("POST", `${path}/run`)}
        >
          Run now
        </Button>
        {onEdit && (
          <Button variant="secondary" onClick={onEdit}>
            Edit
          </Button>
        )}
        <Button
          variant="danger"
          disabled={action.pending}
          onClick={() => (confirming ? send("DELETE", path) : setConfirming(true))}
          onBlur={() => setConfirming(false)}
        >
          {confirming ? "Delete for good?" : "Delete"}
        </Button>
      </div>
      <Notice error={action.error} />
    </article>
  );
}
