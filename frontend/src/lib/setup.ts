import "server-only";
import { redirect } from "next/navigation";
import { fetchFromBackend } from "@/lib/server-api";
import type { Credential, CvSummary, JobList, Settings } from "@/types";

export type SetupStep = "search" | "ai" | "cv";

/**
 * What a user still has to set up. The app does nothing useful without it.
 * Someone who already has jobs is finished, so a removed key never locks them out.
 */
export async function getSetup() {
  const [credentials, settings, cvs] = await Promise.all([
    fetchFromBackend<Credential[]>("/credentials"),
    fetchFromBackend<Settings>("/settings"),
    fetchFromBackend<CvSummary[]>("/cvs"),
  ]);
  const hasKey = (provider: string | null) => credentials.some((credential) => credential.provider === provider);
  const missing: SetupStep[] = [];
  if (!hasKey("apify")) missing.push("search");
  if (!settings.aiModel || !hasKey(settings.aiProvider)) missing.push("ai");
  if (!cvs.some((cv) => cv.profileConfirmedAt)) missing.push("cv");
  const finished = missing.length === 0 || (await fetchFromBackend<JobList>("/jobs?view=all")).total > 0;
  return { credentials, settings, cvs, missing, finished };
}

/** For pages that need a finished setup. */
export async function requireSetup() {
  if (!(await getSetup()).finished) redirect("/start");
}
