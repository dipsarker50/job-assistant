import type { FoundJob } from "../jobs/job.js";
import type { CountryCode } from "./countries.js";
import type { PlanFilters } from "./dto/search.dto.js";
import { skillPattern } from "./rank.js";
import { readVisa } from "./sources/visa.js";

const TYPES = {
  fulltime: /\bfull[\s_-]?time\b|\bpermanent\b/i,
  parttime: /\bpart[\s_-]?time\b/i,
  contract: /\bcontract(or)?\b|\btemporary\b|\bfreelance\b/i,
  internship: /\bintern(ship)?\b/i,
};
const LEVELS = {
  entry: /\b(entry|junior|jr|trainee|intern(ship)?|graduate|fresher|fresh)\b/i,
  mid: /\bmid\b/i,
  senior: /\b(senior|sr|lead|principal|staff engineer|head|director|executive|chief)\b/i,
};

/** The kinds a text names. Nothing when it names none. */
function named<T extends string>(patterns: Record<T, RegExp>, text: string): T[] {
  return (Object.keys(patterns) as T[]).filter((name) => patterns[name].test(text));
}

function levels(job: FoundJob) {
  // In titles "Executive" is also a normal office job, so only the level field may say it.
  const inTitle = named(LEVELS, job.title.replace(/\bexecutive\b/gi, ""));
  return inTitle.length > 0 ? inTitle : named(LEVELS, job.seniority ?? "");
}

/**
 * Checks what a website could not filter. Adverts that do not name their type or level stay in.
 * Sponsorship is strict, because few adverts offer it.
 */
export function fits(job: FoundJob, filters: PlanFilters, country: CountryCode | null): boolean {
  const { jobType, level, visaSponsorship, without } = filters;
  const types = named(TYPES, `${job.employmentType ?? ""} ${/\bintern(ship)?\b/i.test(job.title) ? "internship" : ""}`);
  if (jobType && types.length > 0 && !types.includes(jobType)) return false;
  const found = levels(job);
  if (level && found.length > 0 && !found.includes(level)) return false;
  if (visaSponsorship && country === "GB" && (job.visa ?? readVisa(job.description)) !== "offered") return false;
  return !without.some((word) => skillPattern(word).test(job.title));
}
