import Link from "next/link";
import { notFound } from "next/navigation";
import { CvReview } from "@/components/documents/cv-review";
import { LetterEditor } from "@/components/documents/letter-editor";
import { PdfPreview } from "@/components/ui/pdf-preview";
import { fetchFromBackend } from "@/lib/server-api";
import type { JobDocument } from "@/types";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await fetchFromBackend<JobDocument>(`/documents/${encodeURIComponent(id)}`);
  if (item.kind === "upload" || !item.draft) notFound();
  const files = `/api/documents/${item.id}`;

  return (
    <>
      <Link href={`/jobs/${item.job.id}`} className="text-sm text-brand underline">
        Back to the job
      </Link>
      <h1 className="mt-3 text-2xl font-semibold break-words">
        {item.kind === "cv" ? "CV" : "Cover letter"} for {item.job.title}
      </h1>
      <p className="mt-1 text-muted">{item.job.company}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">{item.kind === "cv" ? <CvReview item={item} /> : <LetterEditor item={item} />}</div>
        <div className="min-w-0 self-start lg:sticky lg:top-6">
          {item.approvedAt ? (
            <>
              <PdfPreview title="PDF preview" src={`${files}/file?v=${Date.parse(item.approvedAt)}`} />
              <div className="mt-1 flex gap-4 text-sm text-brand underline">
                <a href={`${files}/file`} download>
                  Download PDF
                </a>
                {item.kind === "cv" && <a href={`${files}/latex`}>Download LaTeX</a>}
              </div>
            </>
          ) : (
            <p className="text-muted">The PDF appears here after you approve.</p>
          )}
        </div>
      </div>
    </>
  );
}
