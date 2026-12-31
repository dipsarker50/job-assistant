import { PageMotion } from "@/components/layout/page-motion";
import { ScheduleList } from "@/components/schedules/schedule-list";
import { fetchFromBackend } from "@/lib/server-api";
import { requireSetup } from "@/lib/setup";
import type { CvSummary, Schedule, Settings } from "@/types";

export default async function SchedulesPage() {
  await requireSetup();
  const [schedules, cvs, settings] = await Promise.all([
    fetchFromBackend<Schedule[]>("/schedules"),
    fetchFromBackend<CvSummary[]>("/cvs"),
    fetchFromBackend<Settings>("/settings"),
  ]);
  return (
    <PageMotion>
      <ScheduleList schedules={schedules} cvs={cvs} timezone={settings.timezone} />
    </PageMotion>
  );
}
