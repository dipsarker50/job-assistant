import { readDate, readDescription, readLink, readText } from "../../jobs/job.js";
import { type CountryCode, countryOf } from "../countries.js";
import type { JobSource } from "./source.js";
import { readVisa } from "./visa.js";

/** Indeed accepts only these. Without one, it returns jobs of any age. */
const POSTED = { 1: "1", 7: "7", 30: "" } as const;
const TYPES = { fulltime: "full-time", parttime: "part-time", contract: "contract", internship: "intern" } as const;
const KM_IN_A_MILE = 1.609;

/** Indeed in the United Kingdom, or in the country of the search. https://apify.com/curious_coder/indeed-scraper */
export const indeed: JobSource = {
  actorId: "qA8rz8tR61HdkfTBL",

  buildInput: (query) => {
    const { keyword, country, location, distanceMiles, remote, postedWithinDays, visaSponsorship } = query;
    return {
      country: websiteOf(country),
      query: [keyword, remote && "remote", visaSponsorship && '(sponsorship or "skilled worker")'].filter(Boolean).join(" "),
      ...(location ? { location, radiusKm: Math.round((distanceMiles ?? 10) * KM_IN_A_MILE) } : {}),
      ...(POSTED[postedWithinDays] ? { postedWithinDays: POSTED[postedWithinDays] } : {}),
      count: indeed.fetchCount!(query),
    };
  },

  // The scraper cannot filter by these, but extra results cost almost nothing ($0.0001 each).
  fetchCount: ({ jobType, visaSponsorship, maxJobs }) =>
    jobType || visaSponsorship ? Math.min(maxJobs * 4, 200) : maxJobs,

  accepts: (job, { jobType, visaSponsorship }) =>
    (!jobType || Boolean(job.employmentType?.toLowerCase().includes(TYPES[jobType]))) &&
    (!visaSponsorship || job.visa === "offered"),

  readJob(item, { country } = {}) {
    const title = readText(item.title);
    if (!title || item.expired === true) return null;
    const id = readText(item.id, 100);
    const company = item.companyDetails as { name?: unknown } | null | undefined;
    const jobUrl = id && `https://${ADDRESSES[websiteOf(country)] ?? websiteOf(country)}.indeed.com/viewjob?jk=${encodeURIComponent(id)}`;
    const description = readDescription(item.jobDescription);
    const known = new Set([...readLabels(item.benefits), ...readLabels(item.jobTypes)]);
    const labels = readLabels(item.attributes);
    return {
      source: "indeed",
      externalId: id,
      title,
      company: readText(company?.name) ?? readText(item.jobSourceName) ?? "Unknown company",
      location: readText(item.formattedLocation) ?? "Not specified",
      description,
      salary: readSalary(item.salary),
      skills: labels.filter((label) => !known.has(label)).slice(0, 100),
      seniority: null,
      employmentType: readText(item.jobTypes),
      postedAt: readTime(item.pubDate),
      deadline: readTime(item.expirationDate),
      applyUrl: readLink(item.originalApplyUrl) ?? jobUrl,
      jobUrl,
      visa: websiteOf(country) === "uk" ? readVisa([description, ...labels, ...known].join("\n")) : null,
    };
  },
};

const websiteOf = (country: CountryCode = "GB") => countryOf(country).indeed ?? "uk";
/** Web addresses that do not start with the short name. */
const ADDRESSES: Record<string, string> = { us: "www", my: "malaysia" };

/** Lists here hold texts or { key, label }. */
function readLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => readText((entry as { label?: unknown } | null)?.label ?? entry, 100) ?? []);
}

/** Dates here are milliseconds. */
const readTime = (value: unknown) => readDate(typeof value === "number" && value < 8.64e15 ? new Date(value).toISOString() : value);

/** For example "GBP 40,000 - 50,000 per year". */
function readSalary(value: unknown): string | null {
  const { min, max, type, currencyCode } = (value ?? {}) as Record<string, unknown>;
  const amounts = [...new Set([min, max])].filter((amount) => typeof amount === "number" && amount > 0) as number[];
  if (amounts.length === 0) return null;
  const range = amounts.map((amount) => amount.toLocaleString("en-GB")).join(" - ");
  const period = readText(type, 20)?.toLowerCase();
  return [readText(currencyCode, 5), range, period && `per ${period}`].filter(Boolean).join(" ");
}
