import { z } from "zod";
import { COUNTRY_CODES } from "../countries.js";

const cvId = z.uuid("Unknown CV").optional();
const postedWithinDays = z.literal([1, 7, 30], "Choose how recent the jobs should be").default(7);
const jobType = z.enum(["", "fulltime", "parttime", "contract", "internship"], "Unknown job type").default("");

/** One job title on one website. */
export const titleSearchSchema = z.object({
  source: z.enum(["linkedin", "bdjobs", "indeed"], "Choose a website"),
  keyword: z.string("Enter a job title").trim().min(2, "Enter a job title").max(100, "This job title is too long"),
  /** Not for Bdjobs, which always searches Bangladesh. */
  location: z.string().trim().max(100, "This location is too long").default(""),
  remote: z.boolean().default(false),
  postedWithinDays,
  /** Indeed only: how far from the location. */
  distanceMiles: z.literal([5, 10, 25, 50], "Choose a distance").optional(),
  /** Indeed only: adverts that mention visa sponsorship. */
  visaSponsorship: z.boolean().optional(),
  /** Not for LinkedIn, which no longer filters by these. The level is for Bdjobs only. */
  jobType,
  jobLevel: z.enum(["", "Entry", "Mid", "Top"], "Unknown job level").default(""),
  maxJobs: z.int("Enter a whole number").min(1, "Ask for at least 1 job").max(100, "Ask for 100 jobs at most").default(25),
  cvId,
});
export type TitleSearchDto = z.infer<typeof titleSearchSchema>;
export type SearchFilters = Omit<TitleSearchDto, "source" | "keyword" | "maxJobs" | "cvId">;

const country = z.enum(COUNTRY_CODES, "Choose a country");
/** Short texts without empty or repeated ones. */
const list = (most: number, tooMany: string) =>
  z
    .array(z.string().trim().max(60, "One of these is too long"))
    .max(50, tooMany)
    .transform((all) => {
      const seen = new Set<string>();
      return all.filter((text) => text !== "" && !seen.has(text.toLowerCase()) && seen.add(text.toLowerCase()));
    })
    .refine((all) => all.length <= most, tooMany);

/** What to look for with a CV. Saved with the CV, and copied into each search. */
export const searchPlanSchema = z.object({
  titles: list(5, "Keep up to 5 job titles").refine((all) => all.length > 0, "Add at least one job title"),
  skills: list(15, "Keep up to 15 skills"),
  filters: z
    .object({
      home: country,
      /** Where the user wants to work. */
      countries: z
        .array(country)
        .max(3, "Choose up to 3 countries")
        .transform((all) => [...new Set(all)]),
      /** Only remote jobs in these countries. */
      remoteOnly: z.boolean().default(false),
      /** Also remote jobs elsewhere that accept people from the home country. */
      remoteAbroad: z.boolean().default(false),
      jobType,
      level: z.enum(["", "entry", "mid", "senior"], "Unknown level").default(""),
      /** For jobs in the United Kingdom. */
      visaSponsorship: z.boolean().default(false),
      without: list(20, "Keep up to 20 words to leave out"),
      postedWithinDays,
    })
    .refine(
      ({ countries, remoteAbroad }) => countries.length > 0 || remoteAbroad,
      "Choose a country, or remote jobs from other countries",
    ),
});
export type SearchPlan = z.infer<typeof searchPlanSchema>;
export type CvSearch = SearchPlan;
export type PlanFilters = SearchPlan["filters"];

/** Looks on several websites for jobs that fit a CV. */
export const cvSearchSchema = searchPlanSchema.extend({ source: z.literal("cv"), cvId });

export const createSearchSchema = z.discriminatedUnion("source", [titleSearchSchema, cvSearchSchema], "Choose a website");
export type CreateSearchDto = z.infer<typeof createSearchSchema>;

const MOST_SCORED = 20;

/** How a search is kept in the database. */
export function toColumns(search: CreateSearchDto) {
  if (search.source === "cv") {
    const { source, titles, skills, filters } = search;
    return { source, keyword: titles.join(", "), maxJobs: MOST_SCORED, filters: { titles, skills, filters } };
  }
  const { source, keyword, maxJobs, cvId: _, ...filters } = search;
  return { source, keyword, maxJobs, filters };
}

type Columns = { source: string; keyword: string; maxJobs: number; filters: unknown; cvId: string | null };
/** The reverse. Only rows made with toColumns are stored. */
export function fromColumns({ source, keyword, maxJobs, filters, cvId }: Columns): CreateSearchDto {
  const shared = { ...(filters as object), source, cvId: cvId ?? undefined };
  return (source === "cv" ? shared : { ...shared, keyword, maxJobs }) as CreateSearchDto;
}
