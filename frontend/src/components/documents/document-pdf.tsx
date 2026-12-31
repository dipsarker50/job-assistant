import { PdfPreview } from "@/components/ui/pdf-preview";
import type { JobDocument } from "@/types";

/** The finished PDF. It exists only after the user approves. */
export function DocumentPdf({ item }: { item: JobDocument }) {
  const files = `/api/documents/${item.id}`;
  if (!item.approvedAt) return <p className="mx-1 text-muted">The PDF appears here after you approve.</p>;
  return (
    <div>
      <h2 className="mx-1 mb-2 font-[640]">Your PDF</h2>
      <PdfPreview title="PDF preview" src={`${files}/file?v=${Date.parse(item.approvedAt)}`} />
      <div className="flex flex-wrap gap-x-6">
        <a href={`${files}/file`} download className="link inline-flex min-h-11 items-center">
          Download PDF
        </a>
        {item.kind === "cv" && (
          <a href={`${files}/latex`} className="link inline-flex min-h-11 items-center">
            Download LaTeX
          </a>
        )}
      </div>
    </div>
  );
}
