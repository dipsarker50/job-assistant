"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Cv } from "@/types";

export function CvActions({ cv }: { cv: Cv }) {
  const router = useRouter();
  const action = useAction();
  const [confirming, setConfirming] = useState(false);

  const makeDefault = () =>
    action.run(async () => {
      await sendToBackend("PUT", `/cvs/${cv.id}`, { isDefault: true });
      router.refresh();
    });
  const remove = () =>
    action.run(async () => {
      await sendToBackend("DELETE", `/cvs/${cv.id}`);
      router.push("/cvs");
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center gap-3">
      <h1 className="mr-auto min-w-0 text-2xl font-semibold break-words">{cv.name}</h1>
      <Notice error={action.error} />
      {cv.isDefault ? (
        <span className="text-sm text-muted">Default CV</span>
      ) : (
        <Button variant="secondary" disabled={action.pending} onClick={makeDefault}>
          Make default
        </Button>
      )}
      {confirming ? (
        <>
          <Button variant="danger" disabled={action.pending} onClick={remove}>
            Delete with all versions
          </Button>
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </>
      ) : (
        <Button variant="danger" onClick={() => setConfirming(true)}>
          Delete
        </Button>
      )}
    </div>
  );
}
