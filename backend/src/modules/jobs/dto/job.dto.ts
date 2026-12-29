import { z } from "zod";
import { SOURCES } from "../job.js";

export const VIEWS = [
  "new",
  "qualified",
  "open",
  "applied",
  "interview",
  "offer",
  "rejected",
  "hidden",
  "all",
] as const;

export const listJobsSchema = z.object({
  view: z.enum(VIEWS, "Unknown view").default("open"),
  source: z.enum(SOURCES, "Unknown website").optional(),
  search: z.string().trim().max(100).default(""),
  sort: z.enum(["score", "newest"], "Unknown order").default("score"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export type ListJobsDto = z.infer<typeof listJobsSchema>;

export const updateJobSchema = z
  .object({
    status: z.enum(["open", "applied", "interview", "offer", "rejected", "hidden"], "Unknown status"),
    notes: z.string().max(10_000, "These notes are too long").transform((text) => text.replaceAll("\0", "")),
  })
  .partial();
export type UpdateJobDto = z.infer<typeof updateJobSchema>;

const cvId = z.uuid("Unknown CV").optional();

export const pasteJobSchema = z.object({
  text: z
    .string("Paste the job post")
    .trim()
    .min(50, "Paste the whole job post")
    .max(30_000, "This job post is too long"),
  cvId,
});
export type PasteJobDto = z.infer<typeof pasteJobSchema>;

export const scoreJobSchema = z.object({ cvId });
export type ScoreJobDto = z.infer<typeof scoreJobSchema>;
