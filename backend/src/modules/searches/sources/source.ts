import type { FoundJob } from "../../jobs/job.js";
import type { CountryCode } from "../countries.js";
import type { SearchFilters } from "../dto/search.dto.js";

/** `country` is set when a search with a CV looks in a whole country. */
export type SearchQuery = SearchFilters & { keyword: string; maxJobs: number; country?: CountryCode };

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
  readJob(item: Record<string, unknown>, query?: Pick<SearchQuery, "country">): FoundJob | null;
};
