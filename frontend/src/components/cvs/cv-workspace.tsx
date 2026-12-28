"use client";

import { useState } from "react";
import { BlockChooser } from "@/components/cvs/block-chooser";
import { CvActions } from "@/components/cvs/cv-actions";
import { ProfileEditor } from "@/components/cvs/profile-editor";
import { SourceEditor } from "@/components/cvs/source-editor";
import { VersionList } from "@/components/cvs/version-list";
import type { Cv } from "@/types";

const tabs = { edit: "LaTeX", changes: "What can change", facts: "Facts", versions: "Versions" };
type Tab = keyof typeof tabs;

export function CvWorkspace({ cv }: { cv: Cv }) {
  const [tab, setTab] = useState<Tab>("edit");
  const latest = cv.versions[0]!;
  const lastWorking = cv.versions.find((version) => !version.error);
  const pdf = `/api/cvs/${cv.id}/versions/${lastWorking?.id}/pdf`;
  /** Rebuilds a panel with fresh data after a new version is saved. */
  const key = latest.id;

  return (
    <>
      <CvActions cv={cv} />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <div role="tablist" className="mb-4 flex flex-wrap gap-x-5 border-b border-line">
            {(Object.keys(tabs) as Tab[]).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`-mb-px min-h-10 border-b-2 text-sm font-medium ${tab === id ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}
              >
                {tabs[id]}
              </button>
            ))}
          </div>
          {/* Kept on the page while hidden, so unsaved edits survive changing tabs. */}
          <div hidden={tab !== "edit"}>
            <SourceEditor key={key} cv={cv} />
          </div>
          <div hidden={tab !== "changes"}>
            <BlockChooser key={key} cv={cv} />
          </div>
          <div hidden={tab !== "facts"}>
            <ProfileEditor key={key} cv={cv} />
          </div>
          <div hidden={tab !== "versions"}>
            <VersionList cv={cv} />
          </div>
        </div>
        <div className="min-w-0">
          {latest.error && (
            <p role="alert" className="mb-3 rounded-md border border-danger bg-surface p-3 text-sm text-danger">
              Version {latest.number} does not compile
              {latest.errorLine ? ` (line ${latest.errorLine})` : ""}: {latest.error}
              {lastWorking && `. Showing version ${lastWorking.number}.`}
            </p>
          )}
          {lastWorking ? (
            <>
              <iframe
                key={lastWorking.id}
                title="CV preview"
                src={`${pdf}#navpanes=0&view=FitH`}
                className="h-[80vh] w-full rounded-md border border-line bg-surface"
              />
              {/* Many phones cannot show a PDF inside a page. */}
              <a href={pdf} target="_blank" className="mt-2 inline-block text-sm text-brand underline">
                Open PDF
              </a>
            </>
          ) : (
            <p className="text-muted">The PDF appears here once the CV compiles.</p>
          )}
        </div>
      </div>
    </>
  );
}
