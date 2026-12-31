import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  UnprocessableEntityException,
} from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import type { JobSearch, Prisma } from "../../generated/prisma/client.js";
import { type Messages, QueueService } from "../../queue/queue.service.js";
import { JobsService } from "../jobs/jobs.service.js";
import { AlertsService } from "../schedules/alerts.service.js";
import { ApifyService } from "./apify.service.js";
import { CvSearchService } from "./cv-search.service.js";
import type { SearchFilters } from "./dto/search.dto.js";
import { bdjobs } from "./sources/bdjobs.js";
import { indeed } from "./sources/indeed.js";
import { linkedin } from "./sources/linkedin.js";
import type { JobSource } from "./sources/source.js";

const SOURCES: Record<string, JobSource> = { linkedin, bdjobs, indeed };

type Save = (data: Prisma.JobSearchUpdateManyMutationInput) => Promise<unknown>;

@Injectable()
export class SearchWorker implements OnApplicationBootstrap {
  private readonly logger = new Logger(SearchWorker.name);

  constructor(
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(ApifyService) private readonly apify: ApifyService,
    @Inject(JobsService) private readonly jobs: JobsService,
    @Inject(CvSearchService) private readonly cvSearch: CvSearchService,
    @Inject(AlertsService) private readonly alerts: AlertsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.work("search", 5, (message) => this.run(message));
  }

  private async run({ userId, searchId }: Messages["search"]): Promise<void> {
    const search = await this.database.run(userId, (tx) =>
      tx.jobSearch.findFirst({ where: { id: searchId, userId, status: "running" } }),
    );
    if (!search) return;
    const save: Save = (data) =>
      this.database.run(userId, (tx) => tx.jobSearch.updateMany({ where: { id: searchId, userId }, data }));

    try {
      const result = await (search.source === "cv" ? this.cvSearch.run(userId, search) : this.searchTitle(userId, search, save));
      await save({ status: "done", ...result, finishedAt: new Date() });
    } catch (problem) {
      const expected = problem instanceof UnprocessableEntityException;
      if (!expected) this.logger.error(`Search failed: ${problem instanceof Error ? problem.name : "unknown"}`);
      const error = expected ? problem.message : "Something went wrong. Please try again.";
      await save({ status: "failed", error, finishedAt: new Date() });
    }
    await this.alerts.sendFinished(userId);
  }
  /** Looks for one job title on one website. */
  private async searchTitle(userId: string, search: JobSearch, save: Save) {
    const source = SOURCES[search.source];
    if (!source) throw new UnprocessableEntityException("This website is not supported");
    let { apifyRunId } = search;
    const { keyword, maxJobs } = search;
    // Only SearchesService writes the column, always as SearchFilters.
    const query = { ...(search.filters as SearchFilters), keyword, maxJobs };
    if (!apifyRunId) {
      apifyRunId = await this.apify.start(userId, source.actorId, source.buildInput(query));
      await save({ apifyRunId });
    }
    const items = await this.apify.collect(userId, apifyRunId, source.fetchCount?.(query) ?? maxJobs);
    const found = items
      .flatMap((item) => source.readJob(item) ?? [])
      .filter((job) => source.accepts?.(job, query) ?? true)
      .slice(0, maxJobs);
    const added = await this.jobs.addFound(userId, found, { searchId: search.id, cvId: search.cvId });
    return { found: found.length, added };
  }
}
