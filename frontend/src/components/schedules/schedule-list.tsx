"use client";

import Link from "next/link";
import { useState } from "react";
import { RefreshWhile } from "@/components/jobs/refresh-while";
import { ScheduleCard } from "@/components/schedules/schedule-card";
import { ScheduleForm } from "@/components/schedules/schedule-form";
import { Button } from "@/components/ui/button";
import type { CvSummary, Schedule } from "@/types";

type Props = { schedules: Schedule[]; cvs: CvSummary[]; timezone: string };

export function ScheduleList({ schedules, cvs, timezone }: Props) {
  /** The id of the one being edited, or "new". */
  const [editing, setEditing] = useState<string | null>(null);
  const ready = cvs.filter((cv) => cv.profileConfirmedAt);
  const close = () => setEditing(null);

  return (
    <div className="mt-6 grid gap-4">
      <RefreshWhile active={schedules.some((schedule) => schedule.searches[0]?.status === "running")} />
      {schedules.map((schedule) =>
        editing === schedule.id ? (
          <ScheduleForm key={schedule.id} schedule={schedule} cvs={ready} onClose={close} />
        ) : (
          <ScheduleCard
            key={schedule.id}
            schedule={schedule}
            timezone={timezone}
            onEdit={ready.length > 0 ? () => setEditing(schedule.id) : undefined}
          />
        ),
      )}
      {ready.length === 0 ? (
        <p className="text-muted">
          Jobs are scored against your CV.{" "}
          <Link href="/cvs" className="text-brand underline">
            Add a CV and confirm its facts
          </Link>{" "}
          first.
        </p>
      ) : editing === "new" ? (
        <ScheduleForm cvs={ready} onClose={close} />
      ) : (
        schedules.length < 5 && (
          <Button className="justify-self-start" onClick={() => setEditing("new")}>
            Add a daily search
          </Button>
        )
      )}
    </div>
  );
}
