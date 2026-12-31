"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DocumentPdf } from "@/components/documents/document-pdf";
import { Button } from "@/components/ui/button";
import { Column, Columns } from "@/components/ui/columns";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { TextArea } from "@/components/ui/text-area";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { LetterDocument } from "@/types";

const LONGEST = 10_000;

export function LetterEditor({ item }: { item: LetterDocument }) {
  const router = useRouter();
  const action = useAction();
  const { warnings } = item.draft!;
  const [text, setText] = useState(item.draft!.text);
  const [saved, setSaved] = useState(text);
  const remaining = warnings.filter((word) => text.includes(word));

  useEffect(() => {
    if (text === saved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [text, saved]);

  const approve = () =>
    action.run(async () => {
      await sendToBackend("PUT", `/documents/${item.id}/letter`, { text });
      setSaved(text);
      router.refresh();
    });

  return (
    <Columns>
      <section className="panel min-w-0 px-5 py-6 wide:px-8">
        <TextArea
          label="Letter"
          hint={`${text.length.toLocaleString("en-US")} of ${LONGEST.toLocaleString("en-US")} characters`}
          className="field-sizing-content min-h-85"
          maxLength={LONGEST}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </section>
      <Column>
        <div role="status">
          {remaining.length > 0 ? (
            <Message tone="warn">
              <strong className="font-[690]">
                Check {remaining.length === 1 ? "this word" : "these words"}:{" "}
                {remaining.map((word) => `“${word}”`).join(", ")}.
              </strong>{" "}
              Your CV and facts do not say {remaining.length === 1 ? "it. Change it or remove it" : "them. Change or remove them"}.
            </Message>
          ) : (
            <Message>No words to check. Read the letter once more.</Message>
          )}
        </div>
        <Notice error={action.error} />
        <Button
          className="justify-self-start max-wide:w-full"
          action={action}
          busy="Making the PDF…"
          done="PDF ready"
          disabled={Boolean(item.approvedAt) && text === saved}
          onClick={approve}
        >
          {item.approvedAt ? "Update PDF" : "Approve and make PDF"}
        </Button>
        <DocumentPdf item={item} />
      </Column>
    </Columns>
  );
}
