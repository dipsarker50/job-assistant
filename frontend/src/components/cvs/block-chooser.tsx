"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Cv } from "@/types";

const modes = [
  { id: "manual", name: "I choose", hint: "Everything ticked below is changed for a job." },
  { id: "auto", name: "AI chooses", hint: "For each job, AI picks from the ticked parts and says why." },
] as const;

export function BlockChooser({ cv }: { cv: Cv }) {
  const router = useRouter();
  const action = useAction();
  const editable = cv.blocks.filter((block) => block.editable).map((block) => block.id);

  const saveBlocks = (next: string[], remove: string[] = []) =>
    action.run(async () => {
      await sendToBackend("PUT", `/cvs/${cv.id}/blocks`, { editable: next, remove });
      router.refresh();
    });
  const saveMode = (tailorMode: Cv["tailorMode"]) =>
    action.run(async () => {
      await sendToBackend("PUT", `/cvs/${cv.id}`, { tailorMode });
      router.refresh();
    });

  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-2" disabled={action.pending}>
        <legend className="mb-2 font-medium">Who picks the parts to change?</legend>
        {modes.map((mode) => (
          <label key={mode.id} className="flex gap-3">
            <input type="radio" name="mode" className="mt-1 accent-brand" checked={cv.tailorMode === mode.id} onChange={() => saveMode(mode.id)} />
            <span>
              {mode.name}
              <span className="block text-sm text-muted">{mode.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className="grid gap-3" disabled={action.pending}>
        <legend className="mb-2 font-medium">Parts that may change</legend>
        {cv.blocks.length === 0 && (
          <p className="text-sm text-muted">
            None were found. Select text in the LaTeX tab and press “Let AI change selected text”.
          </p>
        )}
        {cv.blocks.map((block) => (
          <div key={block.id} className="flex gap-3 rounded-md border border-line bg-surface p-3">
            <label className="flex min-w-0 flex-1 gap-3">
              <input
                type="checkbox"
                className="mt-1 accent-brand"
                checked={block.editable}
                onChange={() =>
                  saveBlocks(block.editable ? editable.filter((id) => id !== block.id) : [...editable, block.id])
                }
              />
              <span className="min-w-0">
                {block.label}
                <span className="mt-1 line-clamp-3 block font-mono text-xs break-words text-muted">{block.text}</span>
              </span>
            </label>
            {block.origin === "custom" && (
              <button type="button" className="self-start text-sm text-danger underline" onClick={() => saveBlocks(editable, [block.id])}>
                Remove
              </button>
            )}
          </div>
        ))}
      </fieldset>
      <Notice error={action.error} />
      <p className="text-sm text-muted">
        Always locked: your name, contact details, job titles, employers and dates
        {cv.lockedSections.length > 0 && `, and these sections: ${cv.lockedSections.join(", ")}`}.
      </p>
    </div>
  );
}
