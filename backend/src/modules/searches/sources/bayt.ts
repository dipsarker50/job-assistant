import { readDate, readDescription, readLink, readText } from "../../jobs/job.js";
import type { JobSource } from "./source.js";

const POSTED = { 1: "past-24h", 7: "past-week", 30: "past-month" } as const;
const TYPES = { fulltime: "full-time", parttime: "part-time", contract: "contract", internship: "internship" } as const;

/** Bayt, for jobs in the Gulf. https://apify.com/blackfalcondata/bayt-scraper */
export const bayt: JobSource = {
  actorId: "RSrQB3yaKHv3m7ndV",

  buildInput: ({ keyword, country, remote, jobType, postedWithinDays, maxJobs }) => ({
    query: keyword,
    ...(country ? { country } : {}),
    // Bayt lists "remote" as a type, so only one of the two can be asked for.
    ...(remote ? { employmentType: "remote" } : jobType ? { employmentType: TYPES[jobType] } : {}),
    datePosted: POSTED[postedWithinDays],
    maxResults: maxJobs,
    descriptionFormat: "text",
  }),

  readJob(item) {
    const title = readText(item.title);
    if (!title) return null;
    const jobUrl = readLink(item.url);
    return {
      source: "bayt",
      externalId: readText(item.jobId, 100) ?? jobUrl,
      title,
      company: readText(item.company) ?? "Unknown company",
      location: readText(item.location) ?? "Not specified",
      description: readDescription(item.description),
      salary: readText(item.salaryText),
      skills: [],
      seniority: readText(item.careerLevel),
      employmentType: readText(item.employmentType),
      postedAt: readDate(item.postedDate),
      deadline: null,
      applyUrl: jobUrl,
      jobUrl,
    };
  },
};
