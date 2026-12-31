"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { Cv } from "@/types";

const modes = [
  { id: "manual", name: "I choose the parts" },
  { id: "auto", name: "AI chooses from the ticked parts" },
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
    <div className="grid gap-4">
      <fieldset disabled={action.pending}>
        <legend className="sr-only">Who picks the parts to change?</legend>
        {modes.map((mode) => (
          <Choice
            key={mode.id}
            type="radio"
            name="mode"
            checked={cv.tailorMode === mode.id}
            onChange={() => saveMode(mode.id)}
          >
            {mode.name}
          </Choice>
        ))}
      </fieldset>
      <fieldset disabled={action.pending}>
        <legend className="mb-1 text-name font-[690]">AI may reword</legend>
        {cv.blocks.length === 0 && (
          <p className="text-muted">
            {cv.design
              ? "Fill in your facts first. Then you can choose the parts here."
              : "No parts were found. Select text in the LaTeX tab and press “Let AI change selected text”."}
          </p>
        )}
        {cv.blocks.map((block) => (
          <div key={block.id} className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <Choice
                type="checkbox"
                checked={block.editable}
                onChange={() =>
                  saveBlocks(block.editable ? editable.filter((id) => id !== block.id) : [...editable, block.id])
                }
              >
                {block.label}
              </Choice>
              <p className="-mt-1.5 mb-2 line-clamp-2 pl-8.5 text-small break-words text-muted">{block.text}</p>
            </div>
            {block.origin === "custom" && (
              <Button type="button" variant="delete" onClick={() => saveBlocks(editable, [block.id])}>
                Remove<span className="sr-only">: {block.label}</span>
              </Button>
            )}
          </div>
        ))}
      </fieldset>
      <Notice error={action.error} />
      <Message tone="info">
        <strong className="font-[690]">Always locked:</strong> name, contact details, job titles, employers and dates.
        {cv.lockedSections.length > 0 && ` Also these sections: ${cv.lockedSections.join(", ")}.`}
      </Message>
    </div>
  );
}
