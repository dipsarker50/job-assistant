"use client";

import Link from "@/components/ui/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ChangeEvent, useState } from "react";
import { CvForm } from "@/components/documents/cv-form";
import { LetterForm } from "@/components/documents/letter-form";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { Button } from "@/components/ui/button";
import { buttonStyle } from "@/components/ui/button-style";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Message } from "@/components/ui/message";
import { Notice } from "@/components/ui/notice";
import { Row, Rows } from "@/components/ui/rows";
import { Section } from "@/components/ui/section";
import { sendToBackend } from "@/lib/api";
import { isWaiting } from "@/lib/next-step";
import { useAction } from "@/lib/use-action";
import type { CvSummary, DocumentSummary, Job } from "@/types";

type Props = { job: Job; cvs: CvSummary[]; documents: DocumentSummary[]; userName: string };
type Kind = "cv" | "letter";
const kinds = [
  { kind: "cv", name: "CV", create: "Create CV", again: "Create another CV" },
  { kind: "letter", name: "Cover letter", create: "Write cover letter", again: "Write another letter" },
] as const;

export function JobDocuments({ job, cvs, documents, userName }: Props) {
  const router = useRouter();
  const upload = useAction();
  const query = useSearchParams();
  const ready = cvs.filter((cv) => cv.profileConfirmedAt);
  /** Only these can be changed for a job. */
  const latex = ready.filter((cv) => cv.kind === "latex");
  const scoredWith = ready.find((cv) => cv.id === job.cv?.id) ?? ready.find((cv) => cv.isDefault) ?? ready[0];
  /** A PDF or Word CV is sent as it is. */
  const own = scoredWith?.kind === "file" ? scoredWith : null;
  // "Create CV" on other pages leads here and opens the window at once.
  const [open, setOpen] = useState<Kind | null>(query.get("create") === "cv" && latex.length > 0 ? "cv" : null);

  function close() {
    setOpen(null);
    if (query.has("create")) history.replaceState(null, "", location.pathname);
  }
  function started() {
    close();
    router.refresh();
  }
  function send(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    void upload.run(async () => {
      input.value = "";
      if (file.size > 5_000_000) throw new Error("This file is larger than 5 MB");
      await sendToBackend("POST", `/jobs/${job.id}/documents/upload?name=${encodeURIComponent(file.name)}`, file);
      router.refresh();
    });
  }

  const others = kinds.filter(({ kind }) => {
    const same = documents.filter((item) => item.kind === kind);
    if (kind === "cv" && latex.length === 0) return false;
    return (same.length > 0 || (kind === "cv" && own)) && same.every((item) => item.status !== "pending");
  });
  return (
    <Section title="Documents">
      <RefreshWhile active={documents.some((item) => item.status === "pending")} />
      {ready.length === 0 && (
        <div className="mb-5">
          <Message tone="info">
            To create a CV or a letter,{" "}
            <Link href="/cvs" className="font-bold underline underline-offset-4">
              add a CV and confirm its facts
            </Link>{" "}
            first.
          </Message>
        </div>
      )}
      <div aria-live="polite">
        <Rows>
          {own && (
            <Row title={own.name} note="Your own CV. You apply with this file.">
              {own.file ? (
                <a href={`/api/cvs/${own.id}/original`} download={own.file} className={buttonStyle("outline")}>
                  Download<span className="sr-only">: {own.file}</span>
                </a>
              ) : (
                <Link href={`/cvs/${own.id}`} className={buttonStyle("outline")}>
                  Open<span className="sr-only">: {own.name}</span>
                </Link>
              )}
            </Row>
          )}
          {kinds.map(({ kind, name, create }) => {
            const same = documents.filter((item) => item.kind === kind);
            if (same.length > 0) return same.map((item) => <DocumentRow key={item.id} item={item} />);
            if (kind === "cv" && own) return null;
            return (
              <Row key={kind} title={name} note="Not written yet">
                <Button
                  variant={kind === "cv" || own ? "dark" : "outline"}
                  disabled={ready.length === 0}
                  aria-haspopup="dialog"
                  onClick={() => setOpen(kind)}
                >
                  {create}
                </Button>
              </Row>
            );
          })}
          {documents
            .filter((item) => item.kind === "upload")
            .map((item) => (
              <DocumentRow key={item.id} item={item} />
            ))}
        </Rows>
      </div>
      <div className="mt-3 -mb-3 -ml-3 flex flex-wrap border-line">
        {others.map(({ kind, create, again }) => (
          <Button key={kind} variant="text" disabled={ready.length === 0} aria-haspopup="dialog" onClick={() => setOpen(kind)}>
            {documents.some((item) => item.kind === kind) ? again : create}
          </Button>
        ))}
        <label
          className={buttonStyle("text", "focus-within:outline-3 focus-within:outline-accent has-disabled:opacity-65")}
        >
          {upload.pending ? "Uploading…" : "Upload a file"}
          <input
            type="file"
            className="sr-only"
            accept=".pdf,.docx,.png,.jpg,.jpeg"
            disabled={upload.pending}
            onChange={send}
          />
        </label>
      </div>
      <div className="mt-4 empty:hidden">
        <Notice error={upload.error} />
      </div>
      <Dialog open={open === "cv"} title={`Create a CV for ${job.title}`} onClose={close}>
        <CvForm job={job} cvs={latex} onStarted={started} onCancel={close} />
      </Dialog>
      <Dialog open={open === "letter"} title="Write a cover letter" onClose={close}>
        <LetterForm job={job} cvs={ready} userName={userName} onStarted={started} onCancel={close} />
      </Dialog>
    </Section>
  );
}

function describe({ kind, status, error, approvedAt }: DocumentSummary) {
  if (isWaiting({ status, error })) return `Waiting. ${error}`;
  if (status === "pending") return "AI is writing…";
  if (kind === "upload") return "Your file";
  if (status === "failed") return null;
  return approvedAt ? "PDF ready" : "Waiting for your review";
}

function DocumentRow({ item }: { item: DocumentSummary }) {
  const router = useRouter();
  const action = useAction();
  const [confirming, setConfirming] = useState(false);
  const written = item.kind !== "upload" && item.status === "ready";

  const remove = () =>
    action.run(async () => {
      await sendToBackend("DELETE", `/documents/${item.id}`);
      setConfirming(false);
      router.refresh();
    });

  return (
    <Row
      title={item.name}
      note={
        <>
          {describe(item)}
          {item.status === "failed" && <span className="block text-bad">{item.error}</span>}
        </>
      }
    >
      {written && (
        <Link href={`/documents/${item.id}`} className={buttonStyle(item.approvedAt ? "outline" : "dark")}>
          {item.approvedAt ? "Open" : "Review"}
          <span className="sr-only">: {item.name}</span>
        </Link>
      )}
      {item.kind === "upload" && (
        <a href={`/api/documents/${item.id}/file`} className={buttonStyle("outline")}>
          Download
          <span className="sr-only">: {item.name}</span>
        </a>
      )}
      {(item.status !== "pending" || isWaiting(item)) && (
        <Button variant="delete" aria-haspopup="dialog" onClick={() => setConfirming(true)}>
          Delete
          <span className="sr-only">: {item.name}</span>
        </Button>
      )}
      <ConfirmDialog
        open={confirming}
        title={`Delete ${item.name}?`}
        confirm="Delete"
        busy="Deleting…"
        action={action}
        onConfirm={remove}
        onClose={() => setConfirming(false)}
      >
        This cannot be undone.
      </ConfirmDialog>
    </Row>
  );
}
