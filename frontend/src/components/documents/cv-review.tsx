"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DocumentPdf } from "@/components/documents/document-pdf";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/choice";
import { Column, Columns } from "@/components/ui/columns";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import { markNewWords } from "@/lib/word-diff";
import type { CvDocument, CvPart } from "@/types";

export function CvReview({ item }: { item: CvDocument }) {
  const router = useRouter();
  const action = useAction();
  const { parts, unchanged } = item.draft!;
  const saved = parts.filter((part) => part.accepted).map((part) => part.id);
  const [accepted, setAccepted] = useState(saved);
  const changed = accepted.length !== saved.length || accepted.some((id) => !saved.includes(id));
  const doubtful = parts.filter((part) => part.warnings.length > 0 && accepted.includes(part.id));

  const approve = () =>
    action.run(async () => {
      await sendToBackend("PUT", `/documents/${item.id}/cv`, { accept: accepted });
      router.refresh();
    });

  return (
    <Columns>
      <Column>
        {parts.map((part) => (
          <PartCard
            key={part.id}
            part={part}
            accepted={accepted.includes(part.id)}
            onToggle={() =>
              setAccepted(
                accepted.includes(part.id) ? accepted.filter((id) => id !== part.id) : [...accepted, part.id],
              )
            }
          />
        ))}
        {unchanged.length > 0 && <p className="mx-1 break-words text-muted">Not changed: {unchanged.join(", ")}.</p>}
        <Notice error={action.error} />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            action={action}
            busy="Making the PDF…"
            done="PDF ready"
            disabled={Boolean(item.approvedAt) && !changed}
            onClick={approve}
          >
            {item.approvedAt ? "Update PDF" : "Approve and make PDF"}
          </Button>
          <span role="status" className="text-muted">
            {accepted.length} of {parts.length} {parts.length === 1 ? "change" : "changes"} will be used.
          </span>
        </div>
      </Column>
      <Column>
        {doubtful.length > 0 ? (
          <Message tone="warn">
            <strong className="font-[690]">Check these words first.</strong> Your CV and facts do not say them:{" "}
            {[...new Set(doubtful.flatMap((part) => part.warnings))].join(", ")}.
          </Message>
        ) : (
          <Message>No words to check. Your CV and facts mention everything in the new text.</Message>
        )}
        <DocumentPdf item={item} />
      </Column>
    </Columns>
  );
}

type PartProps = { part: CvPart; accepted: boolean; onToggle: () => void };

function PartCard({ part, accepted, onToggle }: PartProps) {
  return (
    <Section title={part.label}>
      <div className="-mt-1 grid gap-4 max-wide:gap-5">
        {part.changes.map((change) => (
          <Change key={change.start} before={change.before} after={change.after} used={accepted} />
        ))}
        {part.warnings.length > 0 && (
          <Message tone="warn">Your CV and facts do not say: {part.warnings.join(", ")}.</Message>
        )}
        {part.reason && <p className="break-words text-muted">Reason: {part.reason}</p>}
      </div>
      <div className="mt-2 -mb-2">
        <Choice type="checkbox" checked={accepted} onChange={onToggle}>
          Use the new text<span className="sr-only"> for {part.label}</span>
        </Choice>
      </div>
    </Section>
  );
}

function Change({ before, after, used }: { before: string; after: string; used: boolean }) {
  const pieces = useMemo(() => markNewWords(before, after), [before, after]);
  return (
    <div className="grid gap-3 wide:grid-cols-2 wide:gap-6">
      <div className="min-w-0">
        <h3 className="mb-0.5 text-small font-[620] text-muted">Original</h3>
        <p className="break-words">{before}</p>
      </div>
      <div className="min-w-0 border-line wide:border-l-[1.5px] wide:pl-6">
        <h3 className="mb-0.5 text-small font-[620] text-muted">New</h3>
        <p className={`break-words transition-opacity duration-150 ${used ? "" : "text-muted"}`}>
          {pieces.map(({ text, isNew }, index) => (
            <span key={index}>
              {index > 0 && " "}
              {isNew && used ? (
                <mark className="rounded-[0.375rem] bg-pop box-decoration-clone px-1 py-0.5 text-on-pop">{text}</mark>
              ) : (
                text
              )}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
