import Link from "@/components/ui/link";
import { AddCv } from "@/components/cvs/new-cv-form";
import { PageMotion } from "@/components/layout/page-motion";
import { buttonStyle } from "@/components/ui/button-style";
import { Label } from "@/components/ui/label";
import { PageHead } from "@/components/ui/page-head";
import { Row, Rows } from "@/components/ui/rows";
import { fetchFromBackend } from "@/lib/server-api";
import type { CvSummary } from "@/types";

const MOST = 10;

export default async function CvsPage() {
  const cvs = await fetchFromBackend<CvSummary[]>("/cvs");
  return (
    <PageMotion>
      <PageHead title="CVs" note={`${cvs.length} of ${MOST} used. Jobs are scored against your default CV.`}>
        <AddCv disabled={cvs.length >= MOST} />
      </PageHead>
      <section className="panel px-5 py-6 wide:px-8">
        {cvs.length === 0 ? (
          <>
            <h2 className="heading">No CVs yet</h2>
            <p className="mt-2 text-muted">Add your CV as a PDF, Word or LaTeX file to start.</p>
          </>
        ) : (
          <Rows label="Your CVs">
            {cvs.map((cv) => {
              const { label, tone, action, tab, variant } = describeState(cv);
              return (
                <Row
                  key={cv.id}
                  big
                  title={cv.name}
                  note={`${cv.versions[0] ? `Version ${cv.versions[0].number}` : cv.file ? "Your own file" : "Pasted text"}${cv.isDefault ? ", default CV" : ""}`}
                  label={<Label tone={tone}>{label}</Label>}
                >
                  <Link href={`/cvs/${cv.id}${tab}`} className={buttonStyle(variant)}>
                    {action}
                    <span className="sr-only">: {cv.name}</span>
                  </Link>
                </Row>
              );
            })}
          </Rows>
        )}
      </section>
    </PageMotion>
  );
}

function describeState(cv: CvSummary) {
  if (cv.versions[0]?.error) {
    return { label: "Does not compile", tone: "bad", action: "Fix the CV", tab: "", variant: "dark" } as const;
  }
  if (!cv.profileConfirmedAt) {
    const label = "Facts not confirmed";
    return { label, tone: "pop", action: "Confirm facts", tab: "?tab=facts", variant: "dark" } as const;
  }
  return { label: "Ready", tone: "calm", action: "Open", tab: "", variant: "outline" } as const;
}
