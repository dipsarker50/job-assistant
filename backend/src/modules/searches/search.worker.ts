import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  UnprocessableEntityException,
} from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { type Messages, QueueService } from "../../queue/queue.service.js";
import { JobsService } from "../jobs/jobs.service.js";
import { AlertsService } from "../schedules/alerts.service.js";
import { ApifyService } from "./apify.service.js";
import type { SearchFilters } from "./dto/search.dto.js";
import { bdjobs } from "./sources/bdjobs.js";
import { linkedin } from "./sources/linkedin.js";
import type { JobSource } from "./sources/source.js";

const SOURCES: Record<string, JobSource> = { linkedin, bdjobs };

@Injectable()
export class SearchWorker implements OnApplicationBootstrap {
  private readonly logger = new Logger(SearchWorker.name);

  constructor(
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(ApifyService) private readonly apify: ApifyService,
    @Inject(JobsService) private readonly jobs: JobsService,
    @Inject(AlertsService) private readonly alerts: AlertsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.work("search", 5, (message) => this.run(message));
  }

  private async run({ userId, searchId }: Messages["search"]): Promise<void> {
    const search = await this.database.run(userId, (tx) =>
      tx.jobSearch.findFirst({ where: { id: searchId, userId, status: "running" } }),
    );
    const source = search && SOURCES[search.source];
    if (!source) return;
    const save = (data: Prisma.JobSearchUpdateManyMutationInput) =>
      this.database.run(userId, (tx) => tx.jobSearch.updateMany({ where: { id: searchId, userId }, data }));

    try {
      let { apifyRunId } = search;
      if (!apifyRunId) {
        const { keyword, maxJobs } = search;
        // Only SearchesService writes the column, always as SearchFilters.
        const filters = search.filters as SearchFilters;
        apifyRunId = await this.apify.start(userId, source.actorId, source.buildInput({ ...filters, keyword, maxJobs }));
        await save({ apifyRunId });
      }
      const items = await this.apify.collect(userId, apifyRunId, search.maxJobs);
      const found = items.flatMap((item) => source.readJob(item) ?? []);
      const added = await this.jobs.addFound(userId, found, { searchId, cvId: search.cvId });
      await save({ status: "done", found: found.length, added, finishedAt: new Date() });
    } catch (problem) {
      const expected = problem instanceof UnprocessableEntityException;
      if (!expected) this.logger.error(`Search failed: ${problem instanceof Error ? problem.name : "unknown"}`);
      const error = expected ? problem.message : "Something went wrong. Please try again.";
      await save({ status: "failed", error, finishedAt: new Date() });
    }
    await this.alerts.sendFinished(userId);
  }
}
