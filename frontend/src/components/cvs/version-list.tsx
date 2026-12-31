"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Row, Rows } from "@/components/ui/rows";
import { showToast } from "@/components/ui/toast";
import { getFromBackend, sendToBackend } from "@/lib/api";
import { capitalize, formatMoment } from "@/lib/time";
import { useAction } from "@/lib/use-action";
import type { Cv } from "@/types";

export function VersionList({ cv, timezone }: { cv: Cv; timezone: string }) {
  const router = useRouter();
  const action = useAction();

  /** Restoring adds a new version, so nothing is lost. */
  const restore = (versionId: string) =>
    action.run(async () => {
      const { source } = await getFromBackend<{ source: string }>(`/cvs/${cv.id}/versions/${versionId}`);
      await sendToBackend("POST", `/cvs/${cv.id}/versions`, { source });
      showToast("Restored as a new version.");
      router.refresh();
    });

  return (
    <div className="grid gap-4">
      <Notice error={action.error} />
      <Rows label="Versions">
        {cv.versions.map((version, index) => (
          <Row
            key={version.id}
            title={`Version ${version.number}`}
            note={
              <time dateTime={version.createdAt}>{capitalize(formatMoment(version.createdAt, timezone))}</time>
            }
            label={
              <>
                {version.error && <Label tone="bad">Does not compile</Label>}
                {index === 0 && <Label>Current</Label>}
              </>
            }
          >
            {index > 0 && !cv.design && (
              <Button variant="outline" action={action} busy="Restoring…" onClick={() => restore(version.id)}>
                Restore<span className="sr-only"> version {version.number}</span>
              </Button>
            )}
          </Row>
        ))}
      </Rows>
      <p className="text-small text-muted">The newest 20 versions are kept.</p>
    </div>
  );
}
