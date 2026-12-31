import Link from "next/link";
import { PageMotion } from "@/components/layout/page-motion";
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
    <PageMotion>
      <Link href={`/jobs/${item.job.id}`} transitionTypes={["nav-back"]} className="link">
        Back to the job
      </Link>
      <h1 className="mt-3 title break-words">
        {item.kind === "cv" ? "CV" : "Cover letter"} for {item.job.title}
      </h1>
      <p className="mt-1 text-muted">{item.job.company}</p>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="min-w-0">{item.kind === "cv" ? <CvReview item={item} /> : <LetterEditor item={item} />}</div>
        <div className="min-w-0 self-start xl:sticky xl:top-10">
          {item.approvedAt ? (
            <>
              <PdfPreview title="PDF preview" src={`${files}/file?v=${Date.parse(item.approvedAt)}`} />
              <div className="mt-1 flex gap-4 link">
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
    </PageMotion>
  );
}
