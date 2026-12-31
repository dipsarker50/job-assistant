"use client";

import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { Select } from "@/components/ui/select";
import { sendToBackend } from "@/lib/api";
import { statusNames } from "@/lib/jobs";
import { formatShortDay } from "@/lib/time";
import { useAction } from "@/lib/use-action";
import type { Job, JobStatus as Status } from "@/types";

export function JobStatus({ job, timezone }: { job: Job; timezone: string }) {
  const router = useRouter();
  const action = useAction();
  const change = (status: Status) =>
    action.run(async () => {
      await sendToBackend("PUT", `/jobs/${job.id}`, { status });
      router.refresh();
    });

  return (
    <Section title="Status">
      <Select
        label="Status"
        hideLabel
        value={job.status}
        disabled={action.pending}
        onChange={(event) => change(event.target.value as Status)}
      >
        {Object.entries(statusNames).map(([status, name]) => (
          <option key={status} value={status}>
            {name}
          </option>
        ))}
      </Select>
      <ul aria-label="Earlier changes">
        {job.history
          .slice(-6)
          .toReversed()
          .map(({ status, at }) => (
            <li key={at} className="settle mt-4 grid grid-cols-[4rem_minmax(0,1fr)] gap-3">
              <strong className="font-[680]">{formatShortDay(at, timezone)}</strong>
              {statusNames[status]}
            </li>
          ))}
      </ul>
      <div className="mt-4 empty:hidden">
        <Notice error={action.error} />
      </div>
    </Section>
  );
}
