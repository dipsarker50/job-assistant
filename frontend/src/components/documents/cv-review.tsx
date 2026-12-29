"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvDocument, CvPart } from "@/types";

export function CvReview({ item }: { item: CvDocument }) {
  const router = useRouter();
  const action = useAction();
  const { parts, unchanged } = item.draft!;
  const saved = parts.filter((part) => part.accepted).map((part) => part.id);
  const [accepted, setAccepted] = useState(saved);
  const changed = accepted.length !== saved.length || accepted.some((id) => !saved.includes(id));

  const approve = () =>
    action.run(async () => {
      await sendToBackend("PUT", `/documents/${item.id}/cv`, { accept: accepted });
      router.refresh();
    });

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted">
        Ticked parts use the new text. The others keep your original text. Nothing else in your CV changes.
      </p>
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
      {unchanged.length > 0 && <p className="text-sm text-muted">Not changed: {unchanged.join(", ")}.</p>}
      <Button
        className="justify-self-start"
        disabled={action.pending || (Boolean(item.approvedAt) && !changed)}
        onClick={approve}
      >
        {action.pending ? "Making the PDF…" : item.approvedAt ? "Update PDF" : "Approve and make PDF"}
      </Button>
      <Notice error={action.error} />
    </div>
  );
}

type PartProps = { part: CvPart; accepted: boolean; onToggle: () => void };

function PartCard({ part, accepted, onToggle }: PartProps) {
  return (
    <article className="grid gap-3 rounded-lg border border-line bg-surface p-4 text-sm">
      <label className="flex gap-3">
        <input type="checkbox" className="mt-1 accent-brand" checked={accepted} onChange={onToggle} />
        <span className="min-w-0">
          <span className="font-medium break-words">{part.label}</span>
          {part.reason && <span className="block break-words text-muted">{part.reason}</span>}
        </span>
      </label>
      {part.warnings.length > 0 && (
        <p className="text-danger">
          Check this first. Your CV and facts do not mention: {part.warnings.join(", ")}
        </p>
      )}
      {part.changes.map((change) => (
        <div key={change.start} className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
          <div className="min-w-0">
            <h3 className="text-muted">Original</h3>
            <p className="break-words">{change.before}</p>
          </div>
          <div className="min-w-0">
            <h3 className="text-muted">New</h3>
            <p className="break-words">{change.after}</p>
          </div>
        </div>
      ))}
    </article>
  );
}
