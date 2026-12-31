"use client";

import { useRouter } from "next/navigation";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { sourceNames } from "@/lib/jobs";
import { useAction } from "@/lib/use-action";
import type { JobSearch } from "@/types";

type Props = { searches: JobSearch[]; waiting: number; note: string | null; failed: number };

export function SearchProgress({ searches, waiting, note, failed }: Props) {
  const router = useRouter();
  const action = useAction();
  const running = searches.some((search) => search.status === "running");
  const retry = () =>
    action.run(async () => {
      await sendToBackend("POST", "/jobs/retry-scores");
      router.refresh();
    });

  if (searches.length === 0 && waiting === 0 && failed === 0) return null;
  return (
    <section className="text-sm">
      <RefreshWhile active={running || waiting > 0} />
      <h2 className="font-semibold">Recent searches</h2>
      <div aria-live="polite">
        {waiting > 0 && <p className="mt-2">{note ? `${waiting} waiting. ${note}` : `Scoring ${waiting} more…`}</p>}
        {failed > 0 && (
          <div className="mt-2 grid justify-items-start gap-2">
            <p className="text-danger">{failed} could not be scored. Open one to see why.</p>
            <Button variant="secondary" disabled={action.pending} onClick={retry}>
              Try these again
            </Button>
            <Notice error={action.error} />
          </div>
        )}
        <ul className="mt-2 divide-y divide-line">
          {searches.map((search) => (
            <li key={search.id} className="py-2">
              <span className="break-words">
                {search.keyword}, {sourceNames[search.source]}
              </span>
              <span className={`block ${search.status === "failed" ? "text-danger" : "text-muted"}`}>
                {describeSearch(search)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function describeSearch({
  status,
  error,
  found,
  added,
}: Pick<JobSearch, "status" | "error" | "found" | "added">): string {
  if (status === "running") return "Searching. This can take a few minutes.";
  if (status === "failed") return error ?? "Failed";
  return `${found} found, ${added} new to you`;
}
