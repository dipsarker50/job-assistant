import type { JobSearch, JobStatus, JobSummary } from "@/types";

export const sourceNames: Record<JobSummary["source"] | "cv", string> = {
  linkedin: "LinkedIn",
  bdjobs: "Bdjobs",
  indeed: "Indeed",
  glassdoor: "Glassdoor",
  bayt: "Bayt",
  himalayas: "Himalayas",
  pasted: "Pasted",
  /** A search with a CV. */
  cv: "several websites",
};

export const visaNames = {
  offered: "Mentions visa sponsorship",
  refused: "No visa sponsorship",
  required: "Asks for the right to work in the UK",
};

export const statusNames: Record<JobStatus, string> = {
  open: "Not applied",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  hidden: "Hidden",
};

export const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" });

/** For example "8 January", with the year only when it is far away. */
export function formatDay(date: string) {
  const day = new Date(date);
  const isNear = Math.abs(day.getTime() - Date.now()) < 180 * 86_400_000;
  return day.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: isNear ? undefined : "numeric",
    timeZone: "UTC",
  });
}

/** Bangla text needs its own language mark for the right letters and line height. */
export const langOf = (text: string) => (/[\u0980-\u09ff]/.test(text) ? "bn" : undefined);

/** What a search found, for example "25 found, 2 new to you". */
export function describeSearch({
  status,
  error,
  found,
  added,
  leftOut,
}: Pick<JobSearch, "status" | "error" | "found" | "added" | "leftOut">): string {
  if (status === "running") return "Searching. This can take a few minutes.";
  if (status === "failed") return error ?? "Failed";
  if (leftOut > 0) return `${found} found, the best ${added} added, ${leftOut} left out`;
  return `${found} found, ${added} new to you`;
}
