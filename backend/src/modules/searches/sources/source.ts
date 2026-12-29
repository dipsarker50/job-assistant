import type { FoundJob } from "../../jobs/job.js";
import type { SearchFilters } from "../dto/search.dto.js";

export type SearchQuery = SearchFilters & { keyword: string; maxJobs: number };

/** A job website, reached through a ready-made scraper ("actor") on Apify. */
export type JobSource = {
  actorId: string;
  /** Settings in the form this actor expects. */
  buildInput(query: SearchQuery): Record<string, unknown>;
  /** Returns null for results that are not a job. */
  readJob(item: Record<string, unknown>): FoundJob | null;
};
