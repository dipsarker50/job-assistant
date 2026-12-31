"use client";

import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { sendToBackend } from "@/lib/api";
import { formatDate, statusNames } from "@/lib/jobs";
import { useAction } from "@/lib/use-action";
import type { Job, JobStatus } from "@/types";

export function JobActions({ job }: { job: Job }) {
  const router = useRouter();
  const action = useAction();
  const applyByEmail = job.applyUrl?.startsWith("mailto:");
  const changeStatus = (status: JobStatus) =>
    action.run(async () => {
      await sendToBackend("PUT", `/jobs/${job.id}`, { status });
      router.refresh();
    });

  return (
    <section className="grid gap-4">
      {job.applyUrl && (
        <a
          href={job.applyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="press grid min-h-12 place-items-center rounded-control bg-action px-4 font-semibold text-on-action hover:bg-action-hover"
        >
          {applyByEmail ? "Apply by email" : "Open to apply"}
        </a>
      )}
      {job.jobUrl && job.jobUrl !== job.applyUrl && (
        <a href={job.jobUrl} target="_blank" rel="noopener noreferrer" className="link justify-self-start">
          Original job post
        </a>
      )}
      <Select
        label="Status"
        value={job.status}
        disabled={action.pending}
        onChange={(event) => changeStatus(event.target.value as JobStatus)}
      >
        {Object.entries(statusNames).map(([status, name]) => (
          <option key={status} value={status}>
            {name}
          </option>
        ))}
      </Select>
      {job.history.length > 0 && (
        <ul className="grid gap-1 text-sm text-muted">
          {job.history.slice(-6).map(({ status, at }) => (
            <li key={at}>
              {statusNames[status]} on {formatDate(at)}
            </li>
          ))}
        </ul>
      )}
      <Notice error={action.error} />
    </section>
  );
}
