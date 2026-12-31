import Link from "next/link";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import type { Credential, CvSummary, JobCounts, Settings } from "@/types";

export default async function HomePage() {
  const [user, credentials, settings, cvs, jobs] = await Promise.all([
    requireUser(),
    fetchFromBackend<Credential[]>("/credentials"),
    fetchFromBackend<Settings>("/settings"),
    fetchFromBackend<CvSummary[]>("/cvs"),
    fetchFromBackend<JobCounts>("/jobs/count"),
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
  const counts = [
    { view: "new", label: "New" },
    { view: "qualified", label: "Good match" },
    { view: "open", label: "Not applied" },
    { view: "applied", label: "Applied" },
    { view: "interview", label: "Interview" },
    { view: "offer", label: "Offer" },
  ] as const;

  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome, {user.name}</h1>
      <p className="mt-2 text-muted">
        {isReady ? (
          <>
            Everything is ready.{" "}
            <Link href="/jobs" className="text-brand underline">
              Find jobs
            </Link>{" "}
            or{" "}
            <Link href="/schedules" className="text-brand underline">
              set up a daily search
            </Link>
          </>
        ) : (
          "Finish these steps to get your account ready."
        )}
      </p>
      <ul className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
        {counts.map(({ view, label }) => (
          <li key={view} className="bg-surface">
            <Link href={`/jobs?view=${view}`} className="block p-4 hover:bg-page">
              <span className="block text-2xl font-semibold">{jobs[view]}</span>
              <span className="text-sm text-muted">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <ul className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center justify-between gap-4 p-4">
            <span>{step.label}</span>
            {step.done ? (
              <span className="text-sm font-medium text-brand">Done</span>
            ) : (
              <Link href={step.href} className="text-sm text-brand underline">
                Start
              </Link>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
