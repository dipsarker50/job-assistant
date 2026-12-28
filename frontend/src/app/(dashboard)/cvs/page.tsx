import Link from "next/link";
import { NewCvForm } from "@/components/cvs/new-cv-form";
import { fetchFromBackend } from "@/lib/server-api";
import type { CvSummary } from "@/types";

export default async function CvsPage() {
  const cvs = await fetchFromBackend<CvSummary[]>("/cvs");
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <section>
        <h1 className="text-2xl font-semibold">Your CVs</h1>
        {cvs.length === 0 ? (
          <p className="mt-4 text-muted">Add your LaTeX CV to start. You can keep up to 10.</p>
        ) : (
          <ul className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface">
            {cvs.map((cv) => (
              <li key={cv.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4">
                <Link href={`/cvs/${cv.id}`} className="font-medium text-brand underline">
                  {cv.name}
                </Link>
                {cv.isDefault && <span className="text-sm text-muted">Default</span>}
                <span className="ml-auto text-sm">{describeState(cv)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <NewCvForm />
    </div>
  );
}

function describeState(cv: CvSummary) {
  if (cv.versions[0]?.error) return <span className="text-danger">Does not compile</span>;
  if (!cv.profileConfirmedAt) return <span className="text-muted">Facts not confirmed</span>;
  return <span className="text-brand">Ready</span>;
}
