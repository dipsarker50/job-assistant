import Link from "next/link";
import { PageMotion } from "@/components/layout/page-motion";
import { MatchScale } from "@/components/jobs/match-scale";
import { MovingScore } from "@/components/jobs/moving-score";
import { formatDate } from "@/lib/jobs";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import type { Credential, CvSummary, JobCounts, JobList, Settings } from "@/types";

const stages = [
  { view: "new", label: "New" },
  { view: "qualified", label: "Good match" },
  { view: "open", label: "Not applied" },
  { view: "applied", label: "Applied" },
  { view: "interview", label: "Interview" },
  { view: "offer", label: "Offer" },
] as const;

export default async function HomePage() {
  const [user, credentials, settings, cvs, counts, open] = await Promise.all([
    requireUser(),
    fetchFromBackend<Credential[]>("/credentials"),
    fetchFromBackend<Settings>("/settings"),
    fetchFromBackend<CvSummary[]>("/cvs"),
    fetchFromBackend<JobCounts>("/jobs/count"),
    fetchFromBackend<JobList>("/jobs?view=open&sort=score"),
  ]);
  const steps = [
    { label: "Add an AI key", href: "/settings", done: credentials.some((c) => c.provider !== "apify") },
    { label: "Choose an AI model", href: "/settings", done: Boolean(settings.aiModel) },
    { label: "Add your first CV", href: "/cvs", done: cvs.length > 0 },
    { label: "Confirm the facts in a CV", href: "/cvs", done: cvs.some((cv) => cv.profileConfirmedAt) },
    { label: "Add your Apify key", href: "/settings", done: credentials.some((c) => c.provider === "apify") },
    { label: "Turn on two-step login (optional)", href: "/settings", done: user.twoFactorEnabled, optional: true },
  ];
  const isReady = steps.every((step) => step.done || step.optional);
  const unfinished = steps.filter((step) => !step.done);

  const scored = open.items.flatMap((job) => (job.score === null ? [] : [{ ...job, score: job.score }]));
  const today = new Date().toISOString().slice(0, 10);
  const closing = open.items
    .flatMap((job) => (job.deadline && job.deadline.slice(0, 10) >= today ? [{ ...job, deadline: job.deadline }] : []))
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 4);

  return (
    <PageMotion>
      <h1 className="title">Welcome, {user.name}</h1>
      <p className="mt-2 text-lg text-muted">
        {isReady ? (
          <>
            Everything is ready.{" "}
            <Link href="/jobs" className="link text-ink">
              Find jobs
            </Link>{" "}
            or{" "}
            <Link href="/schedules" className="link text-ink">
              set up a daily search
            </Link>
          </>
        ) : (
          "Finish these steps to get your account ready."
        )}
      </p>

      {!isReady && <Steps steps={steps} />}

      {scored.length > 0 && (
        <section className="mt-10">
          <h2 className="heading">
            {open.total > open.items.length ? `Your best ${scored.length} open jobs` : "Your open jobs"} by match
          </h2>
          {open.total === open.items.length && open.total > scored.length && (
            <p className="text-muted">{open.total - scored.length} without a score</p>
          )}
          <div className="-mt-1">
            <MatchScale
              points={scored.map((job) => ({ ...job, href: `/jobs/${job.id}` }))}
              threshold={open.qualifyThreshold}
            />
          </div>
        </section>
      )}

      <ul className="mt-10 grid grid-cols-3 gap-y-5 border-y border-line py-5 lg:grid-cols-6">
        {stages.map(({ view, label }) => (
          <li key={view}>
            <Link href={`/jobs?view=${view}`} className="group block">
              <span className={`block text-4xl leading-tight font-bold ${counts[view] === 0 ? "text-muted" : ""}`}>
                {counts[view]}
              </span>
              <span className="text-[0.9375rem] group-hover:underline">{label}</span>
            </Link>
          </li>
        ))}
      </ul>

      {scored.length > 0 && (
        <div className={`mt-10 grid gap-10 ${closing.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_20rem]" : ""}`}>
          <section className="min-w-0">
            <h2 className="heading">Look at these first</h2>
            <ul className="mt-4 grid gap-3">
              {scored.slice(0, 3).map((job) => (
                <li key={job.id} className="panel flex gap-4 p-4 sm:p-5">
                  <MovingScore id={job.id} job={job} threshold={open.qualifyThreshold} />
                  <div className="min-w-0">
                    <Link
                      href={`/jobs/${job.id}`}
                      transitionTypes={["nav-forward"]}
                      className="link text-[1.0625rem] font-semibold break-words"
                    >
                      {job.title}
                    </Link>
                    <p className="break-words">
                      {job.company}, {job.location}
                    </p>
                    {job.evaluation && (
                      <p className="mt-2 max-w-[64ch] break-words text-muted">{job.evaluation.summary}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          {closing.length > 0 && (
            <section>
              <h2 className="heading">Closing soonest</h2>
              <ul className="mt-4 grid gap-4">
                {closing.map((job) => (
                  <li key={job.id}>
                    <span className="block font-semibold">{formatDate(job.deadline)}</span>
                    <Link href={`/jobs/${job.id}`} transitionTypes={["nav-forward"]} className="link break-words">
                      {job.title}
                    </Link>
                    <span className="block text-muted">{job.company}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {isReady &&
        unfinished.map((step) => (
          <p key={step.label} className="mt-10 text-muted">
            {step.label}.{" "}
            <Link href={step.href} className="link text-ink">
              Open settings
            </Link>
          </p>
        ))}
    </PageMotion>
  );
}

function Steps({ steps }: { steps: { label: string; href: string; done: boolean }[] }) {
  const next = steps.find((step) => !step.done);
  return (
    <ol className="panel mt-6 max-w-2xl divide-y divide-line">
      {steps.map((step) => (
        <li key={step.label} className="flex min-h-14 items-center justify-between gap-4 px-5 py-3">
          <span className={step.done ? "text-muted" : "font-medium"}>{step.label}</span>
          {step.done ? (
            <span className="font-medium text-good">Done</span>
          ) : (
            <Link
              href={step.href}
              className={
                step === next
                  ? "rounded-control bg-action px-4 py-2 font-semibold text-on-action hover:bg-action-hover"
                  : "link"
              }
            >
              Start<span className="sr-only">: {step.label}</span>
            </Link>
          )}
        </li>
      ))}
    </ol>
  );
}
