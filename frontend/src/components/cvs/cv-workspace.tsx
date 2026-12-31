"use client";

import { useState } from "react";
import { BlockChooser } from "@/components/cvs/block-chooser";
import { CvActions } from "@/components/cvs/cv-actions";
import { ProfileEditor } from "@/components/cvs/profile-editor";
import { SourceEditor } from "@/components/cvs/source-editor";
import { VersionList } from "@/components/cvs/version-list";
import { Thumb } from "@/components/ui/thumb";
import { PdfPreview } from "@/components/ui/pdf-preview";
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
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="min-w-0">
          <div role="tablist" className="relative mb-5 flex flex-wrap gap-1">
            <Thumb active={tab} />
            {(Object.keys(tabs) as Tab[]).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className="choice max-sm:px-2"
              >
                {tabs[id]}
              </button>
            ))}
          </div>
          {/* Kept on the page while hidden, so unsaved edits survive changing tabs. */}
          <div hidden={tab !== "edit"} className="settle">
            <SourceEditor key={key} cv={cv} />
          </div>
          <div hidden={tab !== "changes"} className="settle">
            <BlockChooser key={key} cv={cv} />
          </div>
          <div hidden={tab !== "facts"} className="settle">
            <ProfileEditor key={key} cv={cv} />
          </div>
          <div hidden={tab !== "versions"} className="settle">
            <VersionList cv={cv} />
          </div>
        </div>
        <div className="min-w-0">
          {latest.error && (
            <p role="alert" className="mb-4 rounded-control border border-danger bg-surface p-3 text-danger">
              Version {latest.number} does not compile
              {latest.errorLine ? ` (line ${latest.errorLine})` : ""}: {latest.error}
              {lastWorking && `. Showing version ${lastWorking.number}.`}
            </p>
          )}
          {lastWorking ? (
            <PdfPreview title="CV preview" src={pdf} />
          ) : (
            <p className="text-muted">The PDF appears here once the CV compiles.</p>
          )}
        </div>
      </div>
    </>
  );
}
