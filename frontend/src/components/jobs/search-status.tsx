"use client";

import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { describeSearch, sourceNames } from "@/lib/jobs";
import { formatMoment } from "@/lib/time";
import { useAction } from "@/lib/use-action";
import type { JobSearch } from "@/types";

type Props = {
  searches: JobSearch[];
  waiting: number;
  note: string | null;
  failed: number;
  nextRunAt: string | null;
  timezone: string;
};

/** What the app is doing now, or what it did last. */
export function SearchStatus({ searches, waiting, note, failed, nextRunAt, timezone }: Props) {
  const router = useRouter();
  const action = useAction();
  const running = searches.filter((search) => search.status === "running");
  const [latest, ...older] = searches;
  const retry = () =>
    action.run(async () => {
      await sendToBackend("POST", "/jobs/retry-scores");
      router.refresh();
    });

  return (
    <div className="mb-5 grid gap-3 empty:hidden">
      <RefreshWhile active={running.length > 0 || waiting > 0} />
      {(latest || waiting > 0) && (
        <div className="rounded-card bg-card p-4 max-wide:text-small wide:px-5">
          <div role="status" className="flex items-center gap-4">
            <Icon
              name={running.length > 0 || (waiting > 0 && !note) ? "busy" : "daily"}
              size={26}
              className="text-accent"
            />
            <p className="min-w-0 flex-1 break-words">
              {running.length > 0 ? (
                <>
                  <B>Searching {[...new Set(running.map((search) => sourceNames[search.source]))].join(" and ")}.</B> This
                  can take a few minutes.
                </>
              ) : waiting > 0 && !note ? (
                <>
                  <B>Checking jobs against your CV.</B> Scoring {waiting} more…
                </>
              ) : (
                latest && (
                  <>
                    <B>Last search {formatMoment(latest.createdAt, timezone)}.</B>{" "}
                    {latest.status === "failed" ? "It did not finish." : `${describeSearch(latest)}.`}{" "}
                    {nextRunAt && (
                      <span className="text-muted max-wide:hidden">Next search {formatMoment(nextRunAt, timezone)}.</span>
                    )}
                  </>
                )
              )}
            </p>
          </div>
          {older.length > 0 && (
            <details className="mt-1 pl-10.5 text-small">
              <summary className="link w-fit cursor-pointer py-1">Earlier searches</summary>
              <ul className="mt-1 grid gap-1">
                {older.map((search) => (
                  <li key={search.id} className="break-words">
                    <B>{formatMoment(search.createdAt, timezone)}:</B> {search.keyword}, {sourceNames[search.source]}.{" "}
                    <span className={search.status === "failed" ? "text-bad" : "text-muted"}>{describeSearch(search)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      {waiting > 0 && note && (
        <Message tone="warn" role="status">
          <B>
            {waiting} {waiting === 1 ? "job is" : "jobs are"} waiting.
          </B>{" "}
          {note}
        </Message>
      )}
      {latest?.status === "done" && latest.error && (
        <Message tone="warn">
          <B>The other websites were searched.</B> {latest.error}
        </Message>
      )}
      {latest?.status === "failed" && (
        <Message tone="bad">
          <B>The last search did not finish.</B> {latest.error}{" "}
          {/key|settings/i.test(latest.error ?? "") && (
            <Link href="/settings" className="font-bold underline underline-offset-4">
              Open settings
            </Link>
          )}
        </Message>
      )}
      {failed > 0 && (
        <Message tone="bad">
          <B>
            {failed} {failed === 1 ? "job" : "jobs"} could not be scored.
          </B>{" "}
          Open one to see why.
          <div className="mt-2">
            <Button variant="outline" action={action} busy="Starting…" onClick={retry}>
              Try these again
            </Button>
          </div>
        </Message>
      )}
      <Notice error={action.error} />
    </div>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <strong className="font-[690]">{children}</strong>;
