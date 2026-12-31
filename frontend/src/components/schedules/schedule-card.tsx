"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { Switch } from "@/components/ui/switch";
import { showToast } from "@/components/ui/toast";
import { sendToBackend } from "@/lib/api";
import { describeSearch, sourceNames } from "@/lib/jobs";
import { describePlaces } from "@/lib/search-plan";
import { capitalize, formatMoment, formatRelativeDay } from "@/lib/time";
import { useAction } from "@/lib/use-action";
import type { Schedule } from "@/types";

type Props = { schedule: Schedule; timezone: string; onEdit?: () => void };

export function ScheduleCard({ schedule, timezone, onEdit }: Props) {
  const router = useRouter();
  const action = useAction();
  const [confirming, setConfirming] = useState(false);
  const [last] = schedule.searches;
  const path = `/schedules/${schedule.id}`;
  const quiet = schedule.enabled ? "" : "text-muted";

  const send = (method: "PUT" | "POST", to: string, body?: object) =>
    action.run(async () => {
      await sendToBackend(method, to, body);
      router.refresh();
    });
  const remove = () =>
    action.run(async () => {
      await sendToBackend("DELETE", path);
      setConfirming(false);
      showToast("Daily search deleted.", () => void restore(schedule).then(() => router.refresh()));
      router.refresh();
    });

  return (
    <article className="panel grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 px-5 pt-6 pb-3 wide:grid-cols-[6.5rem_minmax(0,1fr)_auto] wide:px-8">
      <p className={`font-display text-title pt-1.5 wide:pt-2 ${quiet}`}>{schedule.time}</p>
      <div className="wide:order-last">
        <Switch
          label={`${schedule.keyword} at ${schedule.time}`}
          checked={schedule.enabled}
          disabled={action.pending}
          onChange={(enabled) => send("PUT", `${path}/enabled`, { enabled })}
        />
      </div>
      <div className="min-w-0 max-wide:col-span-full max-wide:mt-1">
        <h2 className={`heading break-words ${quiet}`}>{schedule.keyword}</h2>
        <p className="mt-1 text-muted">
          {schedule.source === "cv"
            ? `From your CV: ${describePlaces(schedule.filters.filters)}. The best ${schedule.maxJobs} new jobs.`
            : `${sourceNames[schedule.source]}, up to ${schedule.maxJobs} jobs.`}{" "}
          {schedule.email ? "Emails you about new jobs." : "No email."}
        </p>
      </div>
      <div className="order-last col-span-full min-w-0 wide:col-start-2">
        <p aria-live="polite" className="mt-3 wide:mt-5 flex flex-wrap gap-x-6 gap-y-1">
          <span>
            <strong className="font-[690]">Next:</strong>{" "}
            {schedule.enabled ? capitalize(formatMoment(schedule.nextRunAt, timezone)) : "Off"}
          </span>
          {last && (
            <span className={`min-w-0 break-words ${last.status === "failed" ? "text-bad" : "text-muted"}`}>
              {capitalize(formatRelativeDay(last.createdAt, timezone))}: {describeSearch(last)}
            </span>
          )}
        </p>
        <div className="mt-4 grid gap-3 empty:hidden">
          {last?.status === "done" && last.error && <Message tone="warn">{last.error}</Message>}
          {schedule.error && (
            <Message tone="bad">
              <strong className="font-[690]">The last search did not start.</strong> {schedule.error}
            </Message>
          )}
          {!confirming && <Notice error={action.error} />}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-3 border-t-[1.5px] border-line pt-2">
          <Button
            variant="text"
            className="-ml-3"
            action={action}
            busy="Starting…"
            disabled={last?.status === "running"}
            onClick={() => send("POST", `${path}/run`)}
          >
            Run now
          </Button>
          {onEdit && (
            <Button variant="text" aria-haspopup="dialog" onClick={onEdit}>
              Edit
            </Button>
          )}
          <Button variant="delete" aria-haspopup="dialog" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Delete this daily search?"
        confirm="Delete"
        busy="Deleting…"
        action={action}
        onConfirm={remove}
        onClose={() => setConfirming(false)}
      >
        {schedule.keyword}, every day at {schedule.time}. The jobs it found stay in your list.
      </ConfirmDialog>
    </article>
  );
}

/** The server deletes for good, so Undo adds the same search again. */
async function restore(schedule: Schedule) {
  const { time, email, enabled, cvId } = schedule;
  try {
    await sendToBackend("POST", "/schedules", { ...whatToSearch(schedule), time, email, enabled, ...(cvId && { cvId }) });
    showToast("Daily search is back.");
  } catch (problem) {
    showToast(`It could not be added again. ${problem instanceof Error ? problem.message : ""}`);
  }
}

function whatToSearch(schedule: Schedule) {
  if (schedule.source === "cv") return { source: "cv", ...schedule.filters };
  const { source, keyword, maxJobs, filters } = schedule;
  const { remote, postedWithinDays, location, jobType, jobLevel, distanceMiles, visaSponsorship } = filters;
  const own = {
    linkedin: { location },
    bdjobs: { jobType, jobLevel },
    indeed: { location, jobType, distanceMiles, visaSponsorship },
  }[source];
  return { source, keyword, maxJobs, remote, postedWithinDays, ...own };
}
