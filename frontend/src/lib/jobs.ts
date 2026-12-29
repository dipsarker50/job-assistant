import type { JobStatus, JobSummary } from "@/types";

export const sourceNames: Record<JobSummary["source"], string> = {
  linkedin: "LinkedIn",
  bdjobs: "Bdjobs",
  pasted: "Pasted",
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
