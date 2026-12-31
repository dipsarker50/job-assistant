import { createHash } from "node:crypto";

export const SOURCES = ["linkedin", "bdjobs", "indeed", "glassdoor", "bayt", "himalayas", "pasted"] as const;
export type Source = (typeof SOURCES)[number];

/** A job in one shape, whichever website it came from. */
export type FoundJob = {
  source: Source;
  externalId: string | null;
  title: string;
  company: string;
  location: string;
  description: string;
  salary: string | null;
  skills: string[];
  seniority: string | null;
  employmentType: string | null;
  postedAt: Date | null;
  deadline: Date | null;
  applyUrl: string | null;
  jobUrl: string | null;
  /** UK adverts only: what they say about a visa. */
  visa?: string | null;
};

const MAX_DESCRIPTION = 30_000;

/** The same title, company and place give the same value on every website. */
export function fingerprint(job: Pick<FoundJob, "title" | "company" | "location">): string {
  const parts = [job.title, job.company, job.location].map((part) =>
    part.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim(),
  );
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

/** Cleans one value from outside. Lists are joined and anything else becomes null. */
export function readText(value: unknown, max = 300): string | null {
  if (Array.isArray(value)) {
    const parts = value.map((part) => readText(part, max)).filter(Boolean);
    return readText(parts.join(", "), max);
  }
  if (typeof value !== "string" && typeof value !== "number") return null;
  return String(value).replaceAll("\0", "").trim().slice(0, max) || null;
}

export function readDescription(value: unknown): string {
  return readText(value, MAX_DESCRIPTION) ?? "";
}

export function readDate(value: unknown): Date | null {
  const text = readText(value, 40);
  const date = text ? new Date(text) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

/** Only web and email links, so a job post can never run code when clicked. */
export function readLink(value: unknown): string | null {
  const text = readText(value, 2_000);
  if (!text) return null;
  if (/^mailto:[^\s@?&]+@[^\s@?&]+$/i.test(text)) return text;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
