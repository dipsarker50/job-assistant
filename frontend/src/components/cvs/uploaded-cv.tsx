import { CvActions } from "@/components/cvs/cv-actions";
import { ProfileEditor } from "@/components/cvs/profile-editor";
import { BackLink } from "@/components/ui/back-link";
import { buttonStyle } from "@/components/ui/button-style";
import { Message } from "@/components/ui/message";
import { PdfPreview } from "@/components/ui/pdf-preview";
import type { Cv } from "@/types";

/** A CV that came as a PDF, Word file or text. Only its facts can be edited, never the file. */
export function UploadedCv({ cv, readNow }: { cv: Cv; readNow: boolean }) {
  const original = `/api/cvs/${cv.id}/original`;
  return (
    <>
      <BackLink href="/cvs">All CVs</BackLink>
      <CvActions cv={cv} />
      <div className="grid items-start gap-5 wide:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section aria-label="Facts" className="panel min-w-0 px-5 py-6 wide:px-8">
          <h2 className="heading mb-4">Facts for AI</h2>
          <ProfileEditor cv={cv} readNow={readNow} />
        </section>
        <div className="grid min-w-0 gap-4">
          <Message tone="info">
            {cv.file
              ? "You apply with this file. We never change it. Correcting the facts changes only what AI knows about you."
              : "You pasted this CV as text, so there is no file here. You apply with your own CV file."}
          </Message>
          {cv.file && (
            <div className="min-w-0">
              <a href={original} download={cv.file} className={buttonStyle("outline", "max-w-full")}>
                Download my file
              </a>
              <p className="mt-2 text-small break-words text-muted">{cv.file}</p>
            </div>
          )}
          {cv.file?.toLowerCase().endsWith(".pdf") && (
            <div>
              <PdfPreview title="Your CV" src={original} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
