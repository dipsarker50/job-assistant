import { z } from "zod";

export const createSearchSchema = z.object({
  source: z.enum(["linkedin", "bdjobs"], "Choose a website"),
  keyword: z.string("Enter a job title").trim().min(2, "Enter a job title").max(100, "This job title is too long"),
  /** LinkedIn only. Bdjobs always searches Bangladesh. */
  location: z.string().trim().max(100, "This location is too long").default(""),
  remote: z.boolean().default(false),
  postedWithinDays: z.literal([1, 7, 30], "Choose how recent the jobs should be").default(7),
  /** Bdjobs only: LinkedIn no longer filters by these. */
  jobType: z.enum(["", "fulltime", "parttime", "contract", "internship"], "Unknown job type").default(""),
  jobLevel: z.enum(["", "Entry", "Mid", "Top"], "Unknown job level").default(""),
  maxJobs: z.int("Enter a whole number").min(1, "Ask for at least 1 job").max(100, "Ask for 100 jobs at most").default(25),
  cvId: z.uuid("Unknown CV").optional(),
});
export type CreateSearchDto = z.infer<typeof createSearchSchema>;
export type SearchFilters = Omit<CreateSearchDto, "source" | "keyword" | "maxJobs" | "cvId">;
