import Link from "next/link";
import { PageMotion } from "@/components/layout/page-motion";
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
    <PageMotion>
      <Link href="/jobs" transitionTypes={["nav-back"]} className="link">
        All jobs
      </Link>
      <h1 className="title mt-4 max-w-4xl break-words">{job.title}</h1>
      <p className="mt-2 text-lg text-muted">
        {job.company}, {job.location}
      </p>
      <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:grid-rows-[auto_1fr]">
        <div className="lg:col-start-2">
          <JobActions job={job} />
        </div>
        <div className="grid min-w-0 content-start gap-8 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <ScoreCard job={job} cvs={cvs} threshold={settings.qualifyThreshold} />
          <JobDocuments job={job} cvs={cvs} documents={documents} userName={user.name} />
          <section>
            <h2 className="heading">About the job</h2>
            <dl className="my-5 grid gap-x-6 gap-y-2 sm:grid-cols-[8rem_1fr]">
              {details.map(([name, value]) => (
                <div key={name} className="contents">
                  <dt className="text-muted">{name}</dt>
                  <dd className="min-w-0 break-words max-sm:mb-2">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="max-w-[68ch] leading-7 break-words whitespace-pre-wrap">
              {job.description || "The website gave no description. Open the original post to read it."}
            </p>
          </section>
        </div>
        <div className="lg:col-start-2">
          <JobNotes job={job} />
        </div>
      </div>
    </PageMotion>
  );
}
