import Link from "@/components/ui/link";
import { JobDocuments } from "@/components/documents/job-documents";
import { AllJobsLink } from "@/components/jobs/all-jobs-link";
import { JobPlace } from "@/components/jobs/job-board";
import { JobNotes } from "@/components/jobs/job-notes";
import { JobStatus } from "@/components/jobs/job-status";
import { JobSteps } from "@/components/jobs/job-steps";
import { ApplyLink } from "@/components/jobs/next-action";
import { ScoreAgain } from "@/components/jobs/score-again";
import { WhyScore } from "@/components/jobs/why-score";
import { PageMotion } from "@/components/layout/page-motion";
import { buttonStyle } from "@/components/ui/button-style";
import { Column, Columns } from "@/components/ui/columns";
import { Icon } from "@/components/ui/icon";
import { Message } from "@/components/ui/message";
import { Section } from "@/components/ui/section";
import { formatDay, langOf, sourceNames, visaNames } from "@/lib/jobs";
import { jobSteps, nextStep } from "@/lib/next-step";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import { requireSetup } from "@/lib/setup";
import type { CvSummary, DocumentSummary, Job, Settings } from "@/types";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSetup();
  const { id } = await params;
  const [job, cvs, settings, documents, user] = await Promise.all([
    fetchFromBackend<Job>(`/jobs/${encodeURIComponent(id)}`),
    fetchFromBackend<CvSummary[]>("/cvs"),
    fetchFromBackend<Settings>("/settings"),
    fetchFromBackend<DocumentSummary[]>(`/jobs/${encodeURIComponent(id)}/documents`),
    requireUser(),
  ]);
  const cv =
    documents
      .filter((item) => item.kind === "cv" && item.status !== "failed")
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
  const threshold = settings.qualifyThreshold;
  const review = nextStep(job, cv, threshold).action === "review";
  const details = [
    ["Salary", job.salary ?? "Not given"],
    ["Type", job.employmentType],
    ["Level", job.seniority],
    ["UK visa", job.visa ? visaNames[job.visa] : job.jobUrl?.startsWith("https://uk.indeed.com/") ? "The advert does not say" : null],
    ["Skills", job.skills.join(", ")],
    ["Posted", job.postedAt && formatDay(job.postedAt)],
    ["Apply before", job.deadline && formatDay(job.deadline)],
    ["Found on", sourceNames[job.source]],
  ].filter(([, value]) => value);

  return (
    <PageMotion>
      <AllJobsLink />
      <Columns>
        <Column>
          <section className="panel min-w-0 px-5 py-6 wide:px-8">
            <div className="mb-6 justify-between gap-5 wide:flex">
              <div className="min-w-0">
                <h1 lang={langOf(job.title)} className="font-display text-title break-words">
                  {job.title}
                </h1>
                <JobPlace job={job} />
              </div>
              <div className="flex shrink-0 flex-wrap items-start justify-end gap-3 max-wide:mt-4 max-wide:*:w-full wide:max-w-[55%] empty:hidden">
                {review && (
                  <Link href={`/documents/${cv!.id}`} className={buttonStyle()}>
                    Review CV
                  </Link>
                )}
                {job.applyUrl && <ApplyLink url={job.applyUrl} variant={review ? "outline" : "main"} />}
              </div>
            </div>
            <JobSteps steps={jobSteps(job, cv, threshold)} />
            <WhyScore job={job} threshold={threshold} />
            {job.scoringError && (
              <div className="mt-4">
                <Message tone={job.scoring === "pending" ? "warn" : "bad"} role="status">
                  {job.scoringError}
                </Message>
              </div>
            )}
            <ScoreAgain job={job} cvs={cvs.filter((item) => item.profileConfirmedAt)} />
          </section>
          <JobDocuments job={job} cvs={cvs} documents={documents} userName={user.name} />
          <details className="panel group px-5 py-6 wide:px-8">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-field text-name font-[690] [&::-webkit-details-marker]:hidden">
              Full job description
              <Icon name="down" className="transition-[rotate] duration-220 ease-app group-open:rotate-180" />
            </summary>
            <p lang={langOf(job.description)} className="mt-3 break-words whitespace-pre-wrap">
              {job.description || "The website gave no description. Open the original post to read it."}
            </p>
          </details>
        </Column>
        <Column>
          <JobStatus job={job} timezone={settings.timezone} />
          <JobNotes job={job} />
          <Section title="Details">
            <dl className="-mt-2 divide-y-[1.5px] divide-line">
              {details.map(([name, value]) => (
                <div key={name} className="flex justify-between gap-4 py-3">
                  <dt className="shrink-0 text-muted">{name}</dt>
                  <dd className="min-w-0 text-right font-[640] break-words">{value}</dd>
                </div>
              ))}
            </dl>
            {job.jobUrl && job.jobUrl !== job.applyUrl && (
              <a
                href={job.jobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="link -mb-3 inline-flex min-h-11 items-center"
              >
                {job.source === "himalayas" ? "See this job on Himalayas" : "Original job post"}
              </a>
            )}
          </Section>
        </Column>
      </Columns>
    </PageMotion>
  );
}
