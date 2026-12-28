"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { getFromBackend, sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Cv } from "@/types";

export function VersionList({ cv }: { cv: Cv }) {
  const router = useRouter();
  const action = useAction();

  /** Restoring adds a new version, so nothing is lost. */
  const restore = (versionId: string) =>
    action.run(async () => {
      const { source } = await getFromBackend<{ source: string }>(`/cvs/${cv.id}/versions/${versionId}`);
      await sendToBackend("POST", `/cvs/${cv.id}/versions`, { source });
      router.refresh();
      return "Restored as a new version.";
    });

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">The newest 20 versions are kept.</p>
      <Notice error={action.error} success={action.success} />
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {cv.versions.map((version, index) => (
          <li key={version.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <span className="font-medium">Version {version.number}</span>
            <time dateTime={version.createdAt} className="text-muted" suppressHydrationWarning>
              {new Date(version.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
            </time>
            {version.error && <span className="text-danger">Does not compile</span>}
            <span className="ml-auto">
              {index === 0 ? (
                "Current"
              ) : (
                <Button variant="secondary" disabled={action.pending} onClick={() => restore(version.id)}>
                  Restore
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
