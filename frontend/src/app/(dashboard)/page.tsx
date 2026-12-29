import Link from "next/link";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import type { Credential, CvSummary, Settings } from "@/types";

export default async function HomePage() {
  const [user, credentials, settings, cvs] = await Promise.all([
    requireUser(),
    fetchFromBackend<Credential[]>("/credentials"),
    fetchFromBackend<Settings>("/settings"),
    fetchFromBackend<CvSummary[]>("/cvs"),
  ]);
  const steps = [
    { label: "Add an AI key", href: "/settings", done: credentials.some((c) => c.provider !== "apify") },
    { label: "Choose an AI model", href: "/settings", done: Boolean(settings.aiModel) },
    { label: "Add your first CV", href: "/cvs", done: cvs.length > 0 },
    { label: "Confirm the facts in a CV", href: "/cvs", done: cvs.some((cv) => cv.profileConfirmedAt) },
    { label: "Add your Apify key", href: "/settings", done: credentials.some((c) => c.provider === "apify") },
    { label: "Turn on two-step login (optional)", href: "/settings", done: user.twoFactorEnabled, optional: true },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome, {user.name}</h1>
      <p className="mt-2 text-muted">
        {steps.every((step) => step.done || step.optional) ? (
          <>
            Everything is ready.{" "}
            <Link href="/jobs" className="text-brand underline">
              Find jobs
            </Link>
          </>
        ) : (
          "Finish these steps to get your account ready."
        )}
      </p>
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
