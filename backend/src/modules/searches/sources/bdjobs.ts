import { readDate, readDescription, readLink, readText } from "../../jobs/job.js";
import type { JobSource } from "./source.js";

/** https://apify.com/vero-api/bdjobs-jobs-scraper */
export const bdjobs: JobSource = {
  actorId: "5rkl00rFGoyw7UclT",

  buildInput: ({ keyword, remote, postedWithinDays, jobType, jobLevel, maxJobs }) => ({
    keywords: keyword,
    country: "bd",
    maxItems: maxJobs,
    jobType,
    jobLevel,
    postedWithin: String(postedWithinDays),
    isRemote: remote,
    fetchExtraJobInfo: true,
    descriptionFormat: "text",
  }),

  readJob(item) {
    const title = readText(item.title);
    if (!title) return null;
    const company = item.company as { name?: unknown } | undefined;
    const location = item.location as { formatted?: unknown; city?: unknown } | undefined;
    const jobUrl = readLink(item.url);
    return {
      source: "bdjobs",
      externalId: readText(item.id, 100) ?? jobUrl,
      title,
      company: readText(company?.name) ?? "Unknown company",
      location: readText(location?.formatted) ?? readText(location?.city) ?? "Not specified",
      description: readDescription(item.description),
      salary: readText(item.salaryText),
      skills: Array.isArray(item.skills)
        ? item.skills.flatMap((skill) => readText(skill, 100) ?? []).slice(0, 100)
        : [],
      seniority: readText(item.jobLevel) ?? readText(item.experienceRange),
      employmentType: readText(item.jobType),
      postedAt: readDate(item.postedDate),
      deadline: readDate(item.deadline),
      applyUrl: readLink(item.applyUrl) ?? jobUrl,
      jobUrl,
    };
  },
};
