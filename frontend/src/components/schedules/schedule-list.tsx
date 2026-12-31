"use client";

import Link from "@/components/ui/link";
import { useState } from "react";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { ScheduleCard } from "@/components/schedules/schedule-card";
import { ScheduleForm } from "@/components/schedules/schedule-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Message } from "@/components/ui/message";
import { PageHead } from "@/components/ui/page-head";
import type { CvSummary, Schedule } from "@/types";

const MOST = 5;

type Props = { schedules: Schedule[]; cvs: CvSummary[]; timezone: string };

export function ScheduleList({ schedules, cvs, timezone }: Props) {
  /** The id of the one being edited, or "new". */
  const [editing, setEditing] = useState<string | null>(null);
  // Kept while the window fades out.
  const [edited, setEdited] = useState<Schedule>();
  const ready = cvs.filter((cv) => cv.profileConfirmedAt);
  const close = () => setEditing(null);
  const open = (schedule?: Schedule) => {
    setEdited(schedule);
    setEditing(schedule?.id ?? "new");
  };
  const add = (
    <Button aria-haspopup="dialog" disabled={ready.length === 0 || schedules.length >= MOST} onClick={() => open()}>
      Add a daily search
    </Button>
  );

  return (
    <>
      <RefreshWhile active={schedules.some((schedule) => schedule.searches[0]?.status === "running")} />
      <PageHead
        title="Daily searches"
        note={
          <>
            {schedules.length} of {MOST} used. Times are for{" "}
            <Link href="/settings#preferences" className="underline-offset-4 hover:underline">
              {timezone.split("/").at(-1)!.replaceAll("_", " ")}
            </Link>
            .
          </>
        }
      >
        {add}
      </PageHead>
      <div className="grid gap-5">
        {ready.length === 0 && (
          <Message tone="info">
            Jobs are scored against your CV.{" "}
            <Link href="/cvs" className="font-bold underline underline-offset-4">
              Add a CV and confirm its facts
            </Link>{" "}
            first.
          </Message>
        )}
        {schedules.map((schedule) => (
          <ScheduleCard
            key={schedule.id}
            schedule={schedule}
            timezone={timezone}
            onEdit={ready.length > 0 ? () => open(schedule) : undefined}
          />
        ))}
        {schedules.length === 0 && (
          <section className="panel px-5 py-6 wide:px-8">
            <h2 className="heading">No daily searches yet</h2>
            <p className="mt-2 text-muted">Add one, and the app looks for new jobs every day.</p>
          </section>
        )}
        <p className="mx-1 text-muted">Each search uses your Apify and AI credit.</p>
      </div>
      <Dialog
        open={editing !== null}
        title={edited ? "Change daily search" : "Add a daily search"}
        onClose={close}
      >
        <ScheduleForm key={edited?.id} schedule={edited} cvs={ready} onClose={close} />
      </Dialog>
    </>
  );
}
