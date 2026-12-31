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
  const [latest, ...older] = searches;
  return (
    <section aria-label="Recent searches" className="mt-4 grid gap-2">
      <RefreshWhile active={running || waiting > 0} />
      <div aria-live="polite" className="grid gap-2">
        {waiting > 0 && (
          <p className="font-medium">{note ? `${waiting} waiting. ${note}` : `Scoring ${waiting} more…`}</p>
        )}
        {failed > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-danger">{failed} could not be scored. Open one to see why.</p>
            <Button variant="secondary" disabled={action.pending} onClick={retry}>
              Try these again
            </Button>
            <Notice error={action.error} />
          </div>
        )}
        {latest && (
          <p>
            <span className="text-muted">Last search:</span> <SearchLine search={latest} />
          </p>
        )}
      </div>
      {older.length > 0 && (
        <details>
          <summary className="link w-fit cursor-pointer text-[0.9375rem]">Earlier searches</summary>
          <ul className="mt-2 grid gap-1">
            {older.map((search) => (
              <li key={search.id}>
                <SearchLine search={search} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function SearchLine({ search }: { search: JobSearch }) {
  return (
    <>
      <span className="font-medium break-words">
        {search.keyword}, {sourceNames[search.source]}.
      </span>{" "}
      <span className={search.status === "failed" ? "text-danger" : "text-muted"}>{describeSearch(search)}</span>
    </>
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
