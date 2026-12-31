"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useState } from "react";
import { CvForm } from "@/components/documents/cv-form";
import { LetterForm } from "@/components/documents/letter-form";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Reveal } from "@/components/ui/reveal";
import { sendToBackend } from "@/lib/api";
import { useAction } from "@/lib/use-action";
import type { CvSummary, DocumentSummary, Job } from "@/types";

type Props = { job: Job; cvs: CvSummary[]; documents: DocumentSummary[]; userName: string };

export function JobDocuments({ job, cvs, documents, userName }: Props) {
  const router = useRouter();
  const action = useAction();
  const [open, setOpen] = useState<"cv" | "letter" | null>(null);
  const ready = cvs.filter((cv) => cv.profileConfirmedAt);
  const isPending = (kind: string) => documents.some((item) => item.kind === kind && item.status === "pending");
  const started = () => {
    setOpen(null);
    router.refresh();
  };

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    void action.run(async () => {
      input.value = "";
      if (file.size > 5_000_000) throw new Error("This file is larger than 5 MB");
      await sendToBackend("POST", `/jobs/${job.id}/documents/upload?name=${encodeURIComponent(file.name)}`, file);
      router.refresh();
    });
  }

  return (
    <section className="panel grid gap-4 p-5 sm:p-6">
      <RefreshWhile active={documents.some((item) => item.status === "pending")} />
      <h2 className="heading">Documents for this job</h2>
      {ready.length === 0 && (
        <p className="text-sm text-muted">
          To create a CV or letter,{" "}
          <Link href="/cvs" className="link">
            add a CV and confirm its facts
          </Link>{" "}
          first.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={ready.length === 0 || isPending("cv")}
          aria-expanded={open === "cv"}
          onClick={() => setOpen(open === "cv" ? null : "cv")}
        >
          Create CV
        </Button>
        <Button
          variant="secondary"
          disabled={ready.length === 0 || isPending("letter")}
          aria-expanded={open === "letter"}
          onClick={() => setOpen(open === "letter" ? null : "letter")}
        >
          Write cover letter
        </Button>
        <label className="press grid min-h-11 place-items-center rounded-control border border-edge px-4 text-[0.9375rem] font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink hover:bg-sunken">
          {action.pending ? "Working…" : "Upload a file"}
          <input
            type="file"
            className="sr-only"
            accept=".pdf,.docx,.png,.jpg,.jpeg"
            disabled={action.pending}
            onChange={upload}
          />
        </label>
      </div>
      <Notice error={action.error} />
      <div className="-mt-4">
        <Reveal open={open === "cv"}>
          <div className="pt-4">
            <CvForm job={job} cvs={ready} onStarted={started} />
          </div>
        </Reveal>
        <Reveal open={open === "letter"}>
          <div className="pt-4">
            <LetterForm job={job} cvs={ready} userName={userName} onStarted={started} />
          </div>
        </Reveal>
      </div>
      {documents.length > 0 && (
        <ul className="divide-y divide-line border-t border-line" aria-live="polite">
          {documents.map((item) => (
            <DocumentRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

function DocumentRow({ item }: { item: DocumentSummary }) {
  const router = useRouter();
  const action = useAction();
  const [confirming, setConfirming] = useState(false);
  const file = `/api/documents/${item.id}/file`;
  const state =
    item.status === "pending"
      ? "AI is writing…"
      : item.kind !== "upload" && item.status === "ready"
        ? item.approvedAt
          ? "PDF ready"
          : "Waiting for your review"
        : null;

  const remove = () =>
    action.run(async () => {
      await sendToBackend("DELETE", `/documents/${item.id}`);
      router.refresh();
    });

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-4">
      <span className="min-w-0 flex-1 basis-48">
        <span className="font-medium break-words">{item.name}</span>
        {state && <span className="block text-muted">{state}</span>}
        {item.error && <span className="block text-danger">{item.error}</span>}
        <Notice error={action.error} />
      </span>
      {item.kind !== "upload" && item.status === "ready" && (
        <Link href={`/documents/${item.id}`} transitionTypes={["nav-forward"]} className="link">
          {item.approvedAt ? "Open" : "Review"}
        </Link>
      )}
      {item.kind === "upload" && (
        <a href={file} className="link">
          Download
        </a>
      )}
      {item.status !== "pending" && (
        <button
          type="button"
          disabled={action.pending}
          className="link text-danger"
          onClick={() => (confirming ? remove() : setConfirming(true))}
          onBlur={() => setConfirming(false)}
        >
          {confirming ? "Delete for good?" : "Delete"}
        </button>
      )}
    </li>
  );
}
