import Link from "next/link";
import { fetchFromBackend, requireUser } from "@/lib/server-api";
import type { Credential } from "@/types";

export default async function HomePage() {
  const [user, credentials] = await Promise.all([
    requireUser(),
    fetchFromBackend<Credential[]>("/credentials"),
  ]);
  const steps = [
    { label: "Add your Apify key", done: credentials.some((c) => c.provider === "apify") },
    { label: "Add an AI key", done: credentials.some((c) => c.provider !== "apify") },
    { label: "Turn on two-step login (optional)", done: user.twoFactorEnabled },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome, {user.name}</h1>
      <p className="mt-2 text-muted">Finish these steps to get your account ready.</p>
      <ul className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center justify-between gap-4 p-4">
            <span>{step.label}</span>
            {step.done ? (
              <span className="text-sm font-medium text-brand">Done</span>
            ) : (
              <Link href="/settings" className="text-sm text-brand underline">
                Open settings
              </Link>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
