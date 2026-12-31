import Link from "next/link";
import { ScheduleList } from "@/components/schedules/schedule-list";
import { fetchFromBackend } from "@/lib/server-api";
import type { CvSummary, Schedule, Settings } from "@/types";

export default async function SchedulesPage() {
  const [schedules, cvs, settings] = await Promise.all([
    fetchFromBackend<Schedule[]>("/schedules"),
    fetchFromBackend<CvSummary[]>("/cvs"),
    fetchFromBackend<Settings>("/settings"),
  ]);
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Daily searches</h1>
      <p className="mt-2 text-muted">
        Each one looks for new jobs every day and scores them against your CV. Times are in {settings.timezone}.{" "}
        <Link href="/settings" className="text-brand underline">
          Change timezone
        </Link>
      </p>
      <ScheduleList schedules={schedules} cvs={cvs} timezone={settings.timezone} />
    </div>
  );
}
