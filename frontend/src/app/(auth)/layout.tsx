import type { ReactNode } from "react";
import { type CardJob, JobCard } from "@/components/jobs/job-card";
import { Logo } from "@/components/layout/logo";

const example: CardJob = {
  title: "Full-Stack Developer",
  company: "Northfield Software",
  employmentType: "Full-time",
  status: "open",
  seenAt: null,
  scoring: "done",
  score: 86,
  evaluation: null,
  visa: null,
  cv: null,
  cvDocument: { id: "example", status: "ready", error: null, approvedAt: null },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh wide:grid-cols-2">
      <main className="grid content-center px-5 py-10 wide:px-[16%]">
        <div className="w-full max-w-100">
          <div className="mb-8">
            {/* A full page load, because "/" is a different page after login. */}
            <a href="/" className="block w-fit">
              <Logo />
            </a>
          </div>
          {children}
        </div>
      </main>
      <aside className="grid content-center bg-stage px-5 py-12 text-white wide:px-[16%]">
        <p className="max-w-[17ch] font-display text-title wide:text-headline">
          It finds jobs, checks them with your CV, and helps you apply.
        </p>
        <div className="mt-6 max-w-110 text-ink always-light">
          <JobCard job={example} threshold={50} />
        </div>
        <p className="mt-4 font-[560]">This is an example job.</p>
      </aside>
    </div>
  );
}
