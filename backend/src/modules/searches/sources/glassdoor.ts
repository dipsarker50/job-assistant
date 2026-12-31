import { htmlToText } from "../../../common/html-to-text.js";
import { readDescription, readLink, readText } from "../../jobs/job.js";
import { countryOf } from "../countries.js";
import type { JobSource } from "./source.js";

/** https://apify.com/valig/glassdoor-jobs-scraper */
export const glassdoor: JobSource = {
  actorId: "5OaooRg0FxlRF0L1B",

  buildInput: ({ keyword, country, location, remote, postedWithinDays, maxJobs }) => ({
    keywords: keyword,
    location: country ? countryOf(country).name : location,
    daysOld: postedWithinDays,
    ...(remote ? { remoteWorkType: true } : {}),
    limit: maxJobs,
  }),

  readJob(item) {
    const title = readText(item.title);
    if (!title) return null;
    const employer = item.employer as { name?: unknown } | null | undefined;
    const location = item.location as { name?: unknown } | null | undefined;
    const jobUrl = readLink(item.url);
    const days = item.ageInDays;
    return {
      source: "glassdoor",
      externalId: readText(item.id, 100) ?? jobUrl,
      title,
      company: readText(employer?.name) ?? "Unknown company",
      location: readText(location?.name) ?? "Not specified",
      description: readDescription(typeof item.description === "string" ? htmlToText(item.description) : null),
      salary: readPay(item.pay),
      skills: [],
      seniority: null,
      employmentType: null,
      postedAt: typeof days === "number" && days >= 0 && days < 10_000 ? new Date(Date.now() - days * 86_400_000) : null,
      deadline: null,
      applyUrl: jobUrl,
      jobUrl,
    };
  },
};

/** For example "USD 100,000 - 215,000, annual". */
function readPay(value: unknown): string | null {
  const { min, max, currency, period } = (value ?? {}) as Record<string, unknown>;
  const amounts = [...new Set([min, max])].filter((amount) => typeof amount === "number" && amount > 0) as number[];
  if (amounts.length === 0) return null;
  const range = [readText(currency, 5), amounts.map((amount) => amount.toLocaleString("en-GB")).join(" - ")];
  return [range.filter(Boolean).join(" "), readText(period, 20)?.toLowerCase()].filter(Boolean).join(", ");
}
