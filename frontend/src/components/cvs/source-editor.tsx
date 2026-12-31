"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PhotoList } from "@/components/cvs/photo-list";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { showToast } from "@/components/ui/toast";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Cv, CvVersion } from "@/types";

export function SourceEditor({ cv }: { cv: Cv }) {
  const router = useRouter();
  const save = useAction();
  const allow = useAction();
  const area = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState(cv.source);
  const changed = source !== cv.source;

  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const saveSource = () =>
    save.run(async () => {
      const version = await sendToBackend<CvVersion>("POST", `/cvs/${cv.id}/versions`, { source });
      if (!version.error) showToast(`Version ${version.number} saved.`);
      router.refresh();
    });

  const allowSelection = () =>
    allow.run(async () => {
      const { selectionStart: start, selectionEnd: end } = area.current!.querySelector("textarea")!;
      if (start === end) throw new Error("Select some text in the code first");
      const editable = cv.blocks.filter((block) => block.editable).map((block) => block.id);
      await sendToBackend("PUT", `/cvs/${cv.id}/blocks`, { editable, add: [{ start, end }] });
      router.refresh();
      return "Added. You can see it under “What can change”.";
    });

  return (
    <div ref={area} className="grid gap-4">
      <PhotoList cv={cv} blocked={changed || save.pending} />
      <TextArea
        label="Your CV code"
        hint={changed ? "You have changes that are not saved." : "All changes saved."}
        className="h-[58vh] min-h-100 bg-tint font-mono text-small leading-[1.65]"
        spellCheck={false}
        value={source}
        onChange={(event) => setSource(event.target.value)}
      />
      <Notice error={save.error ?? allow.error} success={allow.success} />
      <div className="flex flex-wrap gap-3 max-wide:*:w-full">
        <Button action={save} busy="Compiling…" disabled={!changed || allow.pending} onClick={saveSource}>
          Save and compile
        </Button>
        <Button
          variant="outline"
          action={allow}
          busy="Adding…"
          disabled={changed || save.pending}
          title={changed ? "Save your changes first" : undefined}
          onClick={allowSelection}
        >
          Let AI change selected text
        </Button>
      </div>
    </div>
  );
}
