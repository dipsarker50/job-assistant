"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PageHead } from "@/components/ui/page-head";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Cv } from "@/types";

/** The name of the CV and what can be done with all of it. */
export function CvActions({ cv }: { cv: Cv }) {
  const router = useRouter();
  const choose = useAction();
  const remove = useAction();
  const [confirming, setConfirming] = useState(false);

  const makeDefault = () =>
    choose.run(async () => {
      await sendToBackend("PUT", `/cvs/${cv.id}`, { isDefault: true });
      router.refresh();
    });
  const deleteCv = () =>
    remove.run(async () => {
      await sendToBackend("DELETE", `/cvs/${cv.id}`);
      router.push("/cvs");
      router.refresh();
    });

  return (
    <>
      <PageHead title={cv.name} note={cv.versions[0] ? `Version ${cv.versions[0].number}` : cv.file ? "Your own file" : "Pasted text"}>
        <div className="flex flex-wrap items-center gap-3">
          {cv.isDefault ? (
            <Label>Default CV</Label>
          ) : (
            <Button variant="outline" action={choose} busy="Saving…" onClick={makeDefault}>
              Make default
            </Button>
          )}
          <Button variant="delete" aria-haspopup="dialog" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        </div>
      </PageHead>
      <div className="mb-5 empty:hidden">
        <Notice error={choose.error} />
      </div>
      <ConfirmDialog
        open={confirming}
        title={`Delete ${cv.name}?`}
        confirm="Delete"
        busy="Deleting…"
        action={remove}
        onConfirm={deleteCv}
        onClose={() => setConfirming(false)}
      >
        This deletes the CV and everything saved with it. It cannot be undone.
      </ConfirmDialog>
    </>
  );
}
