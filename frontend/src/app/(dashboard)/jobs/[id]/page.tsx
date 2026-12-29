import Link from "next/link";
import { JobDocuments } from "@/components/documents/job-documents";
import { JobActions } from "@/components/jobs/job-actions";
import { JobNotes } from "@/components/jobs/job-notes";
import { ScoreCard } from "@/components/jobs/score-card";
import { formatDate, sourceNames } from "@/lib/jobs";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import type { CvSummary, DocumentSummary, Job, Settings } from "@/types";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [job, cvs, settings, documents, user] = await Promise.all([
    fetchFromBackend<Job>(`/jobs/${encodeURIComponent(id)}`),
    fetchFromBackend<CvSummary[]>("/cvs"),
    fetchFromBackend<Settings>("/settings"),
    fetchFromBackend<DocumentSummary[]>(`/jobs/${encodeURIComponent(id)}/documents`),
    requireUser(),
  ]);
  const details = [
    ["Salary", job.salary],
    ["Type", job.employmentType],
    ["Level", job.seniority],
    ["Skills", job.skills.join(", ")],
    ["Posted", job.postedAt && formatDate(job.postedAt)],
    ["Apply before", job.deadline && formatDate(job.deadline)],
    ["Found on", sourceNames[job.source]],
  ].filter(([, value]) => value);

  return (
    <>
      <Link href="/jobs" className="text-sm text-brand underline">
        All jobs
      </Link>
      <h1 className="mt-3 text-2xl font-semibold break-words">{job.title}</h1>
      <p className="mt-1 text-muted">
        {job.company}, {job.location}
      </p>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <JobDocuments job={job} cvs={cvs} documents={documents} userName={user.name} />
          <dl className="mb-6 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[8rem_1fr]">
            {details.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-muted">{name}</dt>
                <dd className="min-w-0 break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="leading-7 break-words whitespace-pre-wrap">
            {job.description || "The website gave no description. Open the original post to read it."}
          </p>
        </div>
        <aside className="grid content-start gap-6 max-lg:order-first">
          <JobActions job={job} />
          <ScoreCard job={job} cvs={cvs} threshold={settings.qualifyThreshold} />
          <JobNotes job={job} />
        </aside>
      </div>
    </>
  );
}
