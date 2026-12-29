"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { LetterDocument } from "@/types";

export function LetterEditor({ item }: { item: LetterDocument }) {
  const router = useRouter();
  const action = useAction();
  const { warnings } = item.draft!;
  const [text, setText] = useState(item.draft!.text);
  const [saved, setSaved] = useState(text);
  const remaining = warnings.filter((word) => text.includes(word));

  const approve = () =>
    action.run(async () => {
      await sendToBackend("PUT", `/documents/${item.id}/letter`, { text });
      setSaved(text);
      router.refresh();
    });

  return (
    <div className="grid gap-4">
      {remaining.length > 0 && (
        <p className="text-sm text-danger">
          Check these words. Your facts do not mention them: {remaining.join(", ")}
        </p>
      )}
      <TextArea
        label="Letter"
        hint="Leave an empty line between paragraphs."
        className="h-[62vh] text-sm leading-6"
        maxLength={10_000}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button
        className="justify-self-start"
        disabled={action.pending || (Boolean(item.approvedAt) && text === saved)}
        onClick={approve}
      >
        {action.pending ? "Making the PDF…" : item.approvedAt ? "Update PDF" : "Approve and make PDF"}
      </Button>
      <Notice error={action.error} />
    </div>
  );
}
