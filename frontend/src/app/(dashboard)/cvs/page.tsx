import Link from "next/link";
import { PageMotion } from "@/components/layout/page-motion";
import { NewCvForm } from "@/components/cvs/new-cv-form";
import { fetchFromBackend } from "@/lib/server-api";
import type { CvSummary } from "@/types";

export default async function CvsPage() {
  const cvs = await fetchFromBackend<CvSummary[]>("/cvs");
  return (
    <PageMotion>
      <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <section>
          <h1 className="title">Your CVs</h1>
          {cvs.length === 0 ? (
            <p className="mt-4 text-muted">Add your LaTeX CV to start. You can keep up to 10.</p>
          ) : (
            <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-5">
              {cvs.map((cv) => (
                <li key={cv.id} className="panel relative flex min-h-40 sm:min-h-52 flex-col p-5 transition-[translate] duration-500 ease-(--spring) focus-within:-translate-y-1 hover:-translate-y-1">
                  <Link href={`/cvs/${cv.id}`} transitionTypes={["nav-forward"]} className="text-xl leading-snug font-bold break-words after:absolute after:inset-0">
                    {cv.name}
                  </Link>
                  <span className="mt-1 text-muted">
                    Version {cv.versions[0]?.number ?? 1}
                    {cv.isDefault && ", default"}
                  </span>
                  <span className="mt-auto pt-6 font-medium">{describeState(cv)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <NewCvForm />
      </div>
    </PageMotion>
  );
}

function describeState(cv: CvSummary) {
  if (cv.versions[0]?.error) return <span className="text-danger">Does not compile</span>;
  if (!cv.profileConfirmedAt) return <span className="text-danger">Facts not confirmed</span>;
  return <span className="text-good">Ready</span>;
}
