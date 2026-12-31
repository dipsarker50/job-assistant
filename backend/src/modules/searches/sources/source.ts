import type { FoundJob } from "../../jobs/job.js";
import type { SearchFilters } from "../dto/search.dto.js";

export type SearchQuery = SearchFilters & { keyword: string; maxJobs: number };

/** A job website, reached through a ready-made scraper ("actor") on Apify. */
export type JobSource = {
  actorId: string;
  /** Settings in the form this actor expects. */
  buildInput(query: SearchQuery): Record<string, unknown>;
  /** How many results to fetch, when some of them will not be accepted. */
  fetchCount?(query: SearchQuery): number;
  /** For filters that the scraper does not have. */
  accepts?(job: FoundJob, query: SearchQuery): boolean;
  /** Returns null for results that are not a job. */
  readJob(item: Record<string, unknown>): FoundJob | null;
};
