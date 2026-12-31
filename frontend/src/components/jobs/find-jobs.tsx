"use client";

import Link from "@/components/ui/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { CvSearchForm } from "@/components/jobs/cv-search-form";
import { PasteJobForm } from "@/components/jobs/paste-job-form";
import { SearchForm } from "@/components/jobs/search-form";
import { Button } from "@/components/ui/button";
import { type ButtonVariant, buttonStyle } from "@/components/ui/button-style";
import { Dialog } from "@/components/ui/dialog";
import { Tabs } from "@/components/ui/tabs";
import type { CvSummary } from "@/types";

const tabs = { cv: "From my CV", search: "Search", paste: "Paste a job" };

type Props = { cvs: CvSummary[]; variant?: ButtonVariant; className?: string };

/** The button that opens the window for adding jobs. */
export function FindJobs({ cvs, variant, className }: Props) {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<keyof typeof tabs>("cv");
  const ready = cvs.filter((cv) => cv.profileConfirmedAt);
  const close = () => setOpen(false);
  const started = () => {
    close();
    if (path !== "/jobs") router.push("/jobs");
    router.refresh();
  };

  return (
    <>
      <Button variant={variant} className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Find jobs
      </Button>
      <Dialog open={open} title="Find jobs" onClose={close}>
        {ready.length === 0 ? (
          <>
            <p>Jobs are scored against your CV. Add a CV and confirm its facts first.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/cvs" onNavigate={close} className={buttonStyle()}>
                Open CVs
              </Link>
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <>
            <Tabs label="How to add jobs" tabs={tabs} current={tab} onChange={setTab} />
            {tab === "cv" ? (
              <CvSearchForm cvs={ready} onCancel={close} onStarted={started} />
            ) : tab === "search" ? (
              <SearchForm cvs={ready} onCancel={close} onStarted={started} />
            ) : (
              <PasteJobForm
                cvs={ready}
                onCancel={close}
                onAdded={(id) => {
                  close();
                  router.push(`/jobs/${id}`);
                }}
              />
            )}
          </>
        )}
      </Dialog>
    </>
  );
}
