import Link from "@/components/ui/link";
import type { ReactNode } from "react";
import { FindJobs } from "@/components/jobs/find-jobs";
import { MatchScale } from "@/components/jobs/match-scale";
import { NextAction } from "@/components/jobs/next-action";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { PageMotion } from "@/components/layout/page-motion";
import { buttonStyle } from "@/components/ui/button-style";
import { Columns } from "@/components/ui/columns";
import { Icon } from "@/components/ui/icon";
import { Label } from "@/components/ui/label";
import { Section } from "@/components/ui/section";
import { describeSearch, langOf, sourceNames } from "@/lib/jobs";
import { isGoodMatch, nextStep } from "@/lib/next-step";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import { capitalize, formatClock, formatMoment, formatRelativeDay, formatShortDay } from "@/lib/time";
import type { Credential, CvSummary, JobCounts, JobList, JobSearch, ListedJob, Schedule, Settings } from "@/types";

const stages = [
  { view: "new", label: "New" },
  { view: "qualified", label: "Good match" },
  { view: "open", label: "Not applied" },
  { view: "applied", label: "Applied" },
  { view: "interview", label: "Interview" },
  { view: "offer", label: "Offer" },
] as const;

export default async function HomePage() {
  const [user, credentials, settings, cvs, counts, open, fresh, searches, schedules] = await Promise.all([
    requireUser(),
    fetchFromBackend<Credential[]>("/credentials"),
    fetchFromBackend<Settings>("/settings"),
    fetchFromBackend<CvSummary[]>("/cvs"),
    fetchFromBackend<JobCounts>("/jobs/count"),
    fetchFromBackend<JobList>("/jobs?view=open&sort=score"),
    fetchFromBackend<JobList>("/jobs?view=new&sort=score"),
    fetchFromBackend<JobSearch[]>("/searches"),
    fetchFromBackend<Schedule[]>("/schedules"),
  ]);
  const steps = [
    { label: "Add an AI key", href: "/settings#keys", done: credentials.some((c) => c.provider !== "apify") },
    { label: "Choose an AI model", href: "/settings#model", done: Boolean(settings.aiModel) },
    { label: "Add your first CV", href: "/cvs", done: cvs.length > 0 },
    { label: "Confirm the facts in a CV", href: "/cvs", done: cvs.some((cv) => cv.profileConfirmedAt) },
    { label: "Add your Apify key", href: "/settings#keys", done: credentials.some((c) => c.provider === "apify") },
    { label: "Turn on two-step login (optional)", href: "/settings#two-step", done: user.twoFactorEnabled, optional: true },
  ];
  const isReady = steps.every((step) => step.done || step.optional);
  const { timezone } = settings;
  const threshold = open.qualifyThreshold;

  const fitting = fresh.items.filter((job) => isGoodMatch(job.score, threshold));
  const best = [fitting[0], open.items[0]].find((job) => job && isGoodMatch(job.score, threshold));
  const scored = open.items.flatMap((job) => (job.score === null ? [] : [{ ...job, score: job.score }]));
  const todo = open.items
    .filter((job) => isGoodMatch(job.score, threshold) && nextStep(job, job.cvDocument, threshold).action)
    .slice(0, 4);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: timezone });
  const closing = open.items
    .flatMap((job) => (job.deadline && job.deadline.slice(0, 10) >= today ? [{ ...job, deadline: job.deadline }] : []))
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 4);
  const nextRunAt = schedules
    .filter((schedule) => schedule.enabled)
    .map((schedule) => schedule.nextRunAt)
    .toSorted()[0];

  return (
    <PageMotion>
      <RefreshWhile active={open.waitingForScore > 0 || searches[0]?.status === "running"} />
      <div className="grid gap-5">
        {isReady ? (
          <Hero fitting={fitting.length} more={fitting.length === fresh.pageSize} best={best} searches={searches} cvs={cvs} />
        ) : (
          <>
            <h1 className="title">Welcome, {user.name}</h1>
            <Section title="Get ready">
              <ul className="-mt-2 divide-y-[1.5px] divide-line">
                {steps.map((step) => (
                  <li key={step.label} className="flex min-h-18.5 items-center justify-between gap-4 py-3">
                    {step.label}
                    {step.done ? (
                      <Label>Done</Label>
                    ) : (
                      <Link href={step.href} className={buttonStyle("outline")}>
                        Start<span className="sr-only">: {step.label}</span>
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          </>
        )}

        <ul className="panel grid grid-cols-3 p-1.5 wide:grid-cols-6 wide:p-2">
          {stages.map(({ view, label }) => (
            <li key={view}>
              <Link
                href={`/jobs?view=${view}`}
                className="press block rounded-[1.25rem] p-3 text-small font-[580] hover:bg-tint wide:px-6 wide:py-4"
              >
                <span className="mb-1.5 block font-display text-title">{counts[view]}</span>
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <Columns even>
          <Section title="What you do next">
            {todo.length > 0 ? (
              <ul className="-mt-4 divide-y-[1.5px] divide-line">
                {todo.map((job) => (
                  <li key={job.id} className="flex items-center gap-5 py-5 last:pb-0 max-wide:flex-wrap max-wide:gap-y-3">
                    <span className="w-12 shrink-0 font-display text-title text-accent">
                      {job.score}
                      <span className="sr-only"> out of 100</span>
                    </span>
                    <div className="min-w-0 flex-1 max-wide:basis-40">
                      <h3 lang={langOf(job.title)} className="text-name font-[690] break-words">
                        <Link href={`/jobs/${job.id}`} className="underline-offset-4 hover:underline">
                          {job.title}
                        </Link>
                      </h3>
                      <p className="text-muted">{nextStep(job, job.cvDocument, threshold).text}</p>
                    </div>
                    <NextAction job={job} threshold={threshold} variant="dark" className="max-wide:w-full" />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">
                Nothing to do now.{nextRunAt && ` The app looks for new jobs ${formatMoment(nextRunAt, timezone)}.`}
              </p>
            )}
          </Section>
          <Section title="What the app did">
            <ul className="grid gap-4">
              {searches.slice(0, 3).map((search) => (
                <Entry
                  key={search.id}
                  when={
                    formatRelativeDay(search.createdAt, timezone) === "today"
                      ? formatClock(search.createdAt, timezone)
                      : formatShortDay(search.createdAt, timezone)
                  }
                >
                  {search.status === "running" ? (
                    <>
                      Searching {sourceNames[search.source]} for {search.keyword}…
                    </>
                  ) : (
                    <>
                      Searched {sourceNames[search.source]} for {search.keyword}.{" "}
                      <span className="text-muted">
                        {search.status === "failed" ? "It did not finish." : `${describeSearch(search)}.`}
                      </span>
                    </>
                  )}
                </Entry>
              ))}
              <Entry when="Next">
                {nextRunAt ? (
                  capitalize(formatMoment(nextRunAt, timezone))
                ) : (
                  <Link href="/schedules" className="link">
                    Add a daily search
                  </Link>
                )}
              </Entry>
            </ul>
          </Section>
        </Columns>

        {scored.length > 0 && (
          <Columns even>
            <Section title={open.total > open.items.length ? `Your best ${scored.length} open jobs` : "All open jobs by score"}>
              <div className="pt-3">
                <MatchScale points={scored.map((job) => ({ ...job, href: `/jobs/${job.id}` }))} threshold={threshold} />
              </div>
            </Section>
            <Section title="Closing soonest">
              {closing.length > 0 ? (
                <ul className="grid gap-4">
                  {closing.map((job) => (
                    <Entry key={job.id} when={formatShortDay(job.deadline)}>
                      <Link
                        href={`/jobs/${job.id}`}
                        lang={langOf(job.title)}
                        className="underline-offset-4 hover:underline max-wide:-my-2.5 max-wide:block max-wide:py-2.5"
                      >
                        {job.title}
                      </Link>
                    </Entry>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">Your open jobs show no closing date.</p>
              )}
            </Section>
          </Columns>
        )}

        {isReady && !user.twoFactorEnabled && (
          <p className="mx-1 text-muted">
            Protect your account with a code from your phone.{" "}
            <Link href="/settings#two-step" className="link">
              Turn on two-step login
            </Link>
          </p>
        )}
      </div>
    </PageMotion>
  );
}

function Entry({ when, children }: { when: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[4rem_minmax(0,1fr)] gap-3">
      <strong className="font-[680]">{when}</strong>
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

type HeroProps = { fitting: number; more: boolean; best?: ListedJob; searches: JobSearch[]; cvs: CvSummary[] };

/** The blue panel: how many new jobs fit, and how the best one was found. */
function Hero({ fitting, more, best, searches, cvs }: HeroProps) {
  const done = searches.filter((search) => search.status === "done");
  const names = [...new Set(done.slice(0, 3).map((search) => sourceNames[search.source]))];
  const latest = done[0];
  const points = best?.evaluation && [
    ...best.evaluation.strengths.slice(0, 2).map((text) => ({ text, fits: true })),
    ...best.evaluation.gaps.slice(0, 1).map((text) => ({ text, fits: false })),
  ];
  const box = "rounded-field bg-white px-4 py-3 text-small font-[680]";
  return (
    <section className="grid items-center gap-6 rounded-[1.75rem] bg-stage p-6 text-white wide:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] wide:gap-10 wide:rounded-[2rem] wide:p-10">
      <div>
        <h1 className="font-display text-title wide:text-hero">
          {fitting === 0
            ? "No new jobs to look at"
            : `${fitting}${more ? "+" : ""} new ${fitting === 1 ? "job fits" : "jobs fit"} your CV`}
        </h1>
        <p className="mt-4 mb-5 font-medium wide:mt-5 wide:mb-6 wide:text-name">
          {names.length > 0
            ? `The app looked on ${names.join(" and ")}, then checked every job against your CV.`
            : "The app finds jobs and checks every one against your CV."}
        </p>
        {fitting > 0 ? (
          <Link href="/jobs?view=new" className={buttonStyle("pop", "max-wide:w-full")}>
            See the new jobs
          </Link>
        ) : (
          <FindJobs cvs={cvs} variant="pop" className="max-wide:w-full" />
        )}
      </div>
      {best && points && (
        <div className="grid grid-cols-2 items-center gap-x-3 gap-y-4 always-light wide:grid-cols-[minmax(0,0.75fr)_26px_minmax(0,1.2fr)_26px_minmax(0,1.1fr)]">
          <div className="self-start wide:self-center">
            <p className="mb-2 text-small font-[620] wide:mb-3">{latest ? `${latest.found} jobs found` : "Your jobs"}</p>
            <ul className="grid gap-2 text-ink">
              {(names.length > 0 ? names : [sourceNames[best.source]]).map((name) => (
                <li key={name} className={box}>
                  {capitalize(name)}
                </li>
              ))}
            </ul>
          </div>
          <Icon name="arrow" size={26} className="max-wide:hidden" />
          <div className="self-start wide:self-center">
            <p className="mb-2 text-small font-[620] wide:mb-3">Your CV</p>
            <ul className={`${box} text-ink`}>
              {points.map(({ text, fits }) => (
                <li key={text} className="flex gap-2 py-1">
                  <Icon name={fits ? "check" : "cross"} size={18} className={`mt-0.5 ${fits ? "text-accent" : "text-on-warn"}`} />
                  <span className="line-clamp-2 min-w-0 break-words">
                    <span className="sr-only">{fits ? "Fits: " : "Missing: "}</span>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <Icon name="arrow" size={26} className="max-wide:hidden" />
          <div className="max-wide:col-span-full">
            <p className="mb-2 text-small font-[620] wide:mb-3">Best job for you</p>
            <Link href={`/jobs/${best.id}`} className={`press block ${box} text-ink`}>
              <span className="mr-1.5 font-display text-headline text-accent">{best.score}</span>
              <span className="font-[560] text-muted">CV match</span>
              <span lang={langOf(best.title)} className="mt-1.5 line-clamp-2 break-words">
                {best.title}
              </span>
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
