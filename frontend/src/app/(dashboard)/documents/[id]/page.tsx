import { notFound } from "next/navigation";
import { CvReview } from "@/components/documents/cv-review";
import { LetterEditor } from "@/components/documents/letter-editor";
import { PageMotion } from "@/components/layout/page-motion";
import { BackLink } from "@/components/ui/back-link";
import { PageHead } from "@/components/ui/page-head";
import { fetchFromBackend } from "@/lib/server-api";
import type { JobDocument } from "@/types";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await fetchFromBackend<JobDocument>(`/documents/${encodeURIComponent(id)}`);
  if (item.kind === "upload" || !item.draft) notFound();
  const parts = item.kind === "cv" ? item.draft.parts.length : 0;
  const note =
    item.kind === "letter"
      ? "Read it and change anything you want."
      : parts === 0
        ? "AI changed nothing. You can still make the PDF."
        : `AI changed ${parts} ${parts === 1 ? "part. Check it" : "parts. Check them"} before the PDF is made.`;

  return (
    <PageMotion>
      <BackLink href={`/jobs/${item.job.id}`}>Back to the job</BackLink>
      <PageHead title={`${item.kind === "cv" ? "CV" : "Cover letter"} for ${item.job.title}`} note={note} />
      {item.kind === "cv" ? <CvReview item={item} /> : <LetterEditor item={item} />}
    </PageMotion>
  );
}
