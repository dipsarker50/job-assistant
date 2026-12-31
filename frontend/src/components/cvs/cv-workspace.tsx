"use client";

import { type ReactNode, useState } from "react";
import { BlockChooser } from "@/components/cvs/block-chooser";
import { CvActions } from "@/components/cvs/cv-actions";
import { DesignPicker } from "@/components/cvs/design-picker";
import { PictureList } from "@/components/cvs/picture-list";
import { ProfileEditor } from "@/components/cvs/profile-editor";
import { SourceEditor } from "@/components/cvs/source-editor";
import { VersionList } from "@/components/cvs/version-list";
import { BackLink } from "@/components/ui/back-link";
import { Message } from "@/components/ui/message";
import { PdfPreview } from "@/components/ui/pdf-preview";
import { Tabs } from "@/components/ui/tabs";
import type { Cv } from "@/types";

const latexTabs = { edit: "LaTeX", changes: "What can change", facts: "Facts", versions: "Versions" };
/** These CVs are written from their facts, so the facts come first. */
const designTabs = { facts: "Facts", edit: "Design", changes: "What can change", versions: "Versions" };
type Tab = keyof typeof latexTabs;

type Props = { cv: Cv; firstTab?: string; readNow: boolean; timezone: string };

export function CvWorkspace({ cv, firstTab, readNow, timezone }: Props) {
  const tabs = cv.design ? designTabs : latexTabs;
  const [tab, setTab] = useState<Tab>(firstTab && firstTab in tabs ? (firstTab as Tab) : cv.design ? "facts" : "edit");
  const latest = cv.versions[0]!;
  const lastWorking = cv.versions.find((version) => !version.error);
  /** Rebuilds a panel with fresh data after a new version is saved. */
  const key = latest.id;
  const panel = (id: Tab, children: ReactNode) => (
    // Kept on the page while hidden, so unsaved edits survive changing tabs.
    <section role="tabpanel" aria-label={tabs[id]} hidden={tab !== id} className="panel settle px-5 py-6 wide:px-8">
      {children}
    </section>
  );

  return (
    <>
      <BackLink href="/cvs">All CVs</BackLink>
      <CvActions cv={cv} />
      <Tabs label="Parts of this CV" tabs={tabs} current={tab} onChange={setTab} />
      <div className="mt-5 grid items-start gap-5 wide:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {panel(
            "edit",
            cv.design ? (
              <DesignPicker cv={cv} />
            ) : (
              <>
                <SourceEditor key={key} cv={cv} />
                <PictureList cv={cv} />
              </>
            ),
          )}
          {panel("changes", <BlockChooser key={key} cv={cv} />)}
          {panel("facts", <ProfileEditor key={key} cv={cv} readNow={readNow} />)}
          {panel("versions", <VersionList cv={cv} timezone={timezone} />)}
        </div>
        <div className="grid min-w-0 gap-4">
          {latest.error && (
            <Message tone="bad" role="alert">
              <strong className="font-[690]">
                Version {latest.number} does not compile{latest.errorLine ? ` (line ${latest.errorLine})` : ""}.
              </strong>{" "}
              {latest.error}
              {lastWorking && ` You see version ${lastWorking.number} here.`}
            </Message>
          )}
          {lastWorking ? (
            <div>
              <PdfPreview title="CV preview" src={`/api/cvs/${cv.id}/versions/${lastWorking.id}/pdf`} />
            </div>
          ) : (
            <p className="mx-1 text-muted">The PDF appears here when the CV compiles.</p>
          )}
        </div>
      </div>
    </>
  );
}
