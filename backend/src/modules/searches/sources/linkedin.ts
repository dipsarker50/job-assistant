import { readDate, readDescription, readLink, readText } from "../../jobs/job.js";
import type { JobSource } from "./source.js";

const POSTED = { 1: "past24Hours", 7: "pastWeek", 30: "pastMonth" } as const;

/** https://apify.com/curious_coder/linkedin-jobs-scraper */
export const linkedin: JobSource = {
  actorId: "hKByXkMQaC5Qt9UMN",

  buildInput: ({ keyword, location, remote, postedWithinDays, maxJobs }) => ({
    // LinkedIn has no remote filter any more, so it goes in the search words.
    keywords: remote ? `${keyword} remote` : keyword,
    ...(location ? { location } : {}),
    datePosted: POSTED[postedWithinDays],
    limitPerSource: maxJobs,
    scrapeCompany: false,
  }),

  readJob(item) {
    const title = readText(item.title);
    if (!title) return null;
    // The part after "?" only tracks visitors. Links to other sites may need theirs.
    const jobUrl = readLink(item.link)?.split("?")[0] ?? null;
    return {
      source: "linkedin",
      externalId: readText(item.id, 100) ?? jobUrl,
      title,
      company: readText(item.companyName) ?? "Unknown company",
      location: readText(item.location) ?? "Not specified",
      description: readDescription(item.descriptionText),
      salary: Array.isArray(item.salaryInfo)
        ? readText(item.salaryInfo.join(" - "))
        : readText(item.salaryInfo),
      skills: [],
      seniority: readText(item.seniorityLevel),
      employmentType: readText(item.employmentType),
      postedAt: readDate(item.postedAt),
      deadline: readDate(item.expireAt),
      applyUrl: readLink(item.applyUrl) ?? jobUrl,
      jobUrl,
    };
  },
};
