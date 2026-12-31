"use client";

import Link from "next/link";
import { useState } from "react";
import { PasteJobForm } from "@/components/jobs/paste-job-form";
import { SearchForm } from "@/components/jobs/search-form";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { Thumb } from "@/components/ui/thumb";
import type { CvSummary } from "@/types";

const tabs = { search: "Search", paste: "Paste a job" };
type Tab = keyof typeof tabs;

/** The page heading with the forms that add jobs. They start open while there are no jobs. */
export function FindJobs({ cvs, startOpen }: { cvs: CvSummary[]; startOpen: boolean }) {
  const [tab, setTab] = useState<Tab>("search");
  const [open, setOpen] = useState(startOpen);
  const ready = cvs.filter((cv) => cv.profileConfirmedAt);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title">Jobs</h1>
        <Button
          variant={open ? "secondary" : "primary"}
          aria-expanded={open}
          aria-controls="find-jobs"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Find jobs"}
        </Button>
      </div>
      <Reveal id="find-jobs" open={open} keep>
        <section className="panel m-px mt-4 p-5">
          <h2 className="heading">Find jobs</h2>
          {ready.length === 0 ? (
            <p className="mt-2 text-muted">
              Jobs are scored against your CV.{" "}
              <Link href="/cvs" className="link text-ink">
                Add a CV and confirm its facts
              </Link>{" "}
              first.
            </p>
          ) : (
            <>
              <div role="tablist" className="relative my-4 flex gap-1">
                <Thumb active={tab} />
                {(Object.keys(tabs) as Tab[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => setTab(id)}
                    className="choice"
                  >
                    {tabs[id]}
                  </button>
                ))}
              </div>
              {tab === "search" ? (
                <SearchForm cvs={ready} onStarted={() => setOpen(false)} />
              ) : (
                <PasteJobForm cvs={ready} />
              )}
            </>
          )}
        </section>
      </Reveal>
    </>
  );
}
