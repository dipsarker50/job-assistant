"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Cv, CvVersion } from "@/types";

export function SourceEditor({ cv }: { cv: Cv }) {
  const router = useRouter();
  const action = useAction();
  const area = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState(cv.source);
  const changed = source !== cv.source;

  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const save = () =>
    action.run(async () => {
      await sendToBackend<CvVersion>("POST", `/cvs/${cv.id}/versions`, { source });
      router.refresh();
    });

  const allowSelection = () =>
    action.run(async () => {
      const { selectionStart: start, selectionEnd: end } = area.current!.querySelector("textarea")!;
      if (start === end) throw new Error("Select some text in the code first");
      const editable = cv.blocks.filter((block) => block.editable).map((block) => block.id);
      await sendToBackend("PUT", `/cvs/${cv.id}/blocks`, { editable, add: [{ start, end }] });
      router.refresh();
      return 'Added. See "What can change".';
    });

  return (
    <div ref={area} className="grid gap-3">
      <TextArea
        label="LaTeX code"
        className="h-[62vh] font-mono text-xs leading-5"
        spellCheck={false}
        value={source}
        onChange={(event) => setSource(event.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={!changed || action.pending} onClick={save}>
          {action.pending ? "Working…" : "Save and compile"}
        </Button>
        <Button
          variant="secondary"
          disabled={changed || action.pending}
          title={changed ? "Save your edits first" : undefined}
          onClick={allowSelection}
        >
          Let AI change selected text
        </Button>
      </div>
      <Notice error={action.error} success={action.success} />
    </div>
  );
}
