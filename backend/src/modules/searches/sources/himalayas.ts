import { UnprocessableEntityException } from "@nestjs/common";
import { htmlToText } from "../../../common/html-to-text.js";
import { type FoundJob, readDate, readDescription, readLink, readText } from "../../jobs/job.js";
import type { CountryCode } from "../countries.js";

const WEBSITE = "https://himalayas.app";
/** 20 jobs each, the newest first. */
const PAGES = 3;
const TRIES = 3;
const PAUSE_MS = 5_000;

/** Paid tasks for training AI models. They look like normal jobs, and one company posts dozens. */
const AI_TRAINING = /\bAI (task|train|tutor)|\bannotat/i;

type Query = { title: string; home: CountryCode; postedWithinDays: number };

/**
 * Remote jobs that accept people from one country. A free public API: https://himalayas.app/api
 * Its terms: keep the apply link as it is, link to the job there, and do not show expired jobs.
 */
export async function searchHimalayas({ title, home, postedWithinDays }: Query, website = WEBSITE): Promise<FoundJob[]> {
  const oldest = Date.now() - postedWithinDays * 86_400_000;
  const found: FoundJob[] = [];
  for (let page = 1; page <= PAGES; page++) {
    const query = new URLSearchParams({ q: title, country: home, ai_training: "hide", sort: "recent", page: String(page) });
    const jobs = await fetchPage(`${website}/jobs/api/search?${query}`);
    if (jobs.length === 0) break;
    found.push(...jobs.flatMap((item) => (item && typeof item === "object" ? (readHimalayasJob(item as Record<string, unknown>) ?? []) : [])));
  }
  return found.filter(
    (job) =>
      (job.postedAt?.getTime() ?? 0) >= oldest && !(job.deadline && job.deadline <= new Date()) && !AI_TRAINING.test(job.title),
  );
}

async function fetchPage(url: string): Promise<unknown[]> {
  for (let left = TRIES; left > 0; left--) {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30_000) }).catch(() => null);
    if (response?.ok) {
      const { jobs } = (await response.json().catch(() => ({}))) as { jobs?: unknown };
      if (Array.isArray(jobs)) return jobs;
      break;
    }
    await response?.body?.cancel();
    if (response && response.status !== 429 && response.status < 500) break;
    if (left > 1) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  }
  throw new UnprocessableEntityException("Himalayas could not be searched. Please try again later.");
}

export function readHimalayasJob(item: Record<string, unknown>): FoundJob | null {
  const title = readText(item.title);
  if (!title) return null;
  const jobUrl = readLink(item.guid);
  return {
    source: "himalayas",
    externalId: readText(item.guid, 500),
    title,
    company: readText(item.companyName) ?? "Unknown company",
    location: readPlace(item.locationRestrictions),
    description: readDescription(typeof item.description === "string" ? htmlToText(item.description) : null),
    salary: readSalary(item),
    skills: [],
    seniority: readText(item.seniority),
    employmentType: readText(item.employmentType),
    postedAt: readSeconds(item.pubDate),
    deadline: readSeconds(item.expiryDate),
    applyUrl: readLink(item.applicationLink) ?? jobUrl,
    jobUrl,
  };
}

/** For example "Remote, 94 countries". */
function readPlace(value: unknown): string {
  const places = Array.isArray(value) ? value.flatMap((place) => readText(place, 60) ?? []) : [];
  if (places.length === 0) return "Remote, worldwide";
  return places.length <= 3 ? `Remote, ${places.join(", ")}` : `Remote, ${places.length} countries`;
}

/** Dates here are seconds. */
const readSeconds = (value: unknown) =>
  readDate(typeof value === "number" && value > 0 && value < 8.64e12 ? new Date(value * 1000).toISOString() : null);

function readSalary({ minSalary, maxSalary, currency, salaryPeriod }: Record<string, unknown>): string | null {
  const amounts = [...new Set([minSalary, maxSalary].map(Number))].filter((amount) => amount > 0);
  if (amounts.length === 0) return null;
  const range = amounts.map((amount) => amount.toLocaleString("en-GB")).join(" - ");
  const period = readText(salaryPeriod, 20);
  return [readText(currency, 5), range, period && `(${period})`].filter(Boolean).join(" ");
}
