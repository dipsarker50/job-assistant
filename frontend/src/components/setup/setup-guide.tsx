"use client";

import { type ReactNode, useState } from "react";
import { AddCv } from "@/components/cvs/new-cv-form";
import { ChooseAi } from "@/components/setup/choose-ai";
import { KeyForm } from "@/components/setup/key-form";
import { Button } from "@/components/ui/button";
import { buttonStyle } from "@/components/ui/button-style";
import { Icon } from "@/components/ui/icon";
import Link from "@/components/ui/link";
import { providers } from "@/lib/providers";
import type { SetupStep } from "@/lib/setup";
import type { Credential, CvSummary, Settings } from "@/types";

type Props = { credentials: Credential[]; settings: Settings; cvs: CvSummary[]; missing: SetupStep[] };

/** The steps of the setup. The first unfinished one is open. */
export function SetupGuide({ credentials, settings, cvs, missing }: Props) {
  /** A finished step that the user opened again. */
  const [reopened, setReopened] = useState<SetupStep | null>(null);
  const current = reopened ?? missing[0];
  const close = () => setReopened(null);
  const apify = credentials.find(({ provider }) => provider === "apify");
  const ready = cvs.find((cv) => cv.profileConfirmedAt);
  const waiting = cvs.filter((cv) => !cv.profileConfirmedAt);

  const steps: { id: SetupStep; title: string; result?: string; content: ReactNode }[] = [
    {
      id: "search",
      title: "Connect the job search",
      result: apify && `Apify key saved. Ends in ${apify.lastFour}`,
      content: (
        <>
          <p>
            The app reads job websites through a service called Apify, with your own account. Apify&apos;s free plan gives
            you $5 of use every month and needs no card. That is enough for more than 1,000 jobs at December 2026 prices.
          </p>
          <KeyForm provider="apify" onSaved={close} />
        </>
      ),
    },
    {
      id: "ai",
      title: "Choose your AI",
      result: settings.aiProvider && settings.aiModel ? `${providers[settings.aiProvider].name}, ${settings.aiModel}` : undefined,
      content: (
        <>
          <p>
            AI reads your CV, scores every job and writes cover letters. It uses your own key. The text of your CV is sent
            to the AI you choose, without your email, phone number and links.
          </p>
          <ChooseAi credentials={credentials} settings={settings} onSaved={close} />
        </>
      ),
    },
    {
      id: "cv",
      title: "Add your CV",
      result: ready?.name,
      content: (
        <>
          <p>AI reads the facts in your CV. You check them and confirm, because every score depends on them.</p>
          {waiting.map((cv) => (
            <div key={cv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[1.125rem] bg-tint px-5 py-4">
              <span className="min-w-0 font-[640] break-words">{cv.name}</span>
              <Link href={`/cvs/${cv.id}${cv.versions[0]?.error ? "" : "?tab=facts"}`} className={buttonStyle("main")}>
                {cv.versions[0]?.error ? "Fix the CV" : "Check the facts"}
              </Link>
            </div>
          ))}
          <div>
            <AddCv />
          </div>
        </>
      ),
    },
  ];

  return (
    <ol className="grid gap-4">
      {steps.map(({ id, title, result, content }, index) => {
        const done = !missing.includes(id);
        const open = current === id;
        return (
          <li key={id} aria-current={open ? "step" : undefined} className="panel min-w-0 px-5 py-5 wide:px-8 wide:py-6">
            <div className="flex items-center gap-4">
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-pill font-[700] ${done ? "bg-accent-fill text-white" : open ? "bg-pop text-on-pop" : "bg-soft"}`}
              >
                {done ? <Icon name="check" /> : index + 1}
                <span className="sr-only">{done ? "Done: " : ""}</span>
              </span>
              <div className="min-w-0 flex-1">
                <h2 className={`heading ${done || open ? "" : "text-muted"}`}>{title}</h2>
                {done && !open && <p className="break-words text-muted">{result}</p>}
              </div>
              {done && (
                <Button variant="text" onClick={() => setReopened(open ? null : id)}>
                  {open ? "Close" : "Change"}
                  <span className="sr-only">: {title}</span>
                </Button>
              )}
            </div>
            {open && <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-6 wide:ml-15">{content}</div>}
          </li>
        );
      })}
    </ol>
  );
}
