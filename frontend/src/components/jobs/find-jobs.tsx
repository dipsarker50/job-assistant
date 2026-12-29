"use client";

import Link from "next/link";
import { useState } from "react";
import { PasteJobForm } from "@/components/jobs/paste-job-form";
import { SearchForm } from "@/components/jobs/search-form";
import type { CvSummary } from "@/types";

const tabs = { search: "Search", paste: "Paste a job" };
type Tab = keyof typeof tabs;

export function FindJobs({ cvs }: { cvs: CvSummary[] }) {
  const [tab, setTab] = useState<Tab>("search");
  const ready = cvs.filter((cv) => cv.profileConfirmedAt);
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="font-semibold">Find jobs</h2>
      {ready.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          Jobs are scored against your CV.{" "}
          <Link href="/cvs" className="text-brand underline">
            Add a CV and confirm its facts
          </Link>{" "}
          first.
        </p>
      ) : (
        <>
          <div role="tablist" className="my-3 flex gap-5 border-b border-line text-sm">
            {(Object.keys(tabs) as Tab[]).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`-mb-px min-h-10 border-b-2 font-medium ${tab === id ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}
              >
                {tabs[id]}
              </button>
            ))}
          </div>
          {tab === "search" ? <SearchForm cvs={ready} /> : <PasteJobForm cvs={ready} />}
        </>
      )}
    </section>
  );
}
