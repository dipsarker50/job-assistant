import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { QueueService } from "../../queue/queue.service.js";
import { CredentialsService } from "../credentials/credentials.service.js";
import { CvsService } from "../cvs/cvs.service.js";
import { planTasks } from "./countries.js";
import { type CreateSearchDto, toColumns } from "./dto/search.dto.js";

const DAILY_LIMIT = 20;
/** No search lives this long, so one that seems to was cut off. */
const CUT_OFF_AFTER_MS = 2 * 60 * 60 * 1000;

const visibleFields = {
  id: true,
  source: true,
  keyword: true,
  status: true,
  error: true,
  found: true,
  added: true,
  leftOut: true,
  createdAt: true,
} as const;

@Injectable()
export class SearchesService {
  constructor(
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(CredentialsService) private readonly credentials: CredentialsService,
    @Inject(CvsService) private readonly cvs: CvsService,
  ) {}

  list(userId: string) {
    return this.database.run(userId, async (tx) => {
      await closeCutOff(tx, userId);
      return tx.jobSearch.findMany({
        where: { userId },
        select: visibleFields,
        orderBy: { createdAt: "desc" },
        take: 5,
      });
    });
  }

  /** `inSameStep` runs in the same transaction, so both happen or neither does. */
  async create(
    userId: string,
    input: CreateSearchDto,
    scheduleId?: string,
    inSameStep?: (tx: Prisma.TransactionClient) => Promise<void>,
  ) {
    // Remote jobs from other countries come from a free website.
    const isFree = input.source === "cv" && input.filters.countries.length === 0;
    if (!isFree && !(await this.credentials.reveal(userId, "apify"))) {
      throw new UnprocessableEntityException("Add your Apify key in Settings first");
    }
    const cv = await this.cvs.getConfirmed(userId, input.cvId);
    const search = await this.database.run(userId, async (tx) => {
      await inSameStep?.(tx);
      await closeCutOff(tx, userId);
      const yesterday = new Date(Date.now() - 86_400_000);
      if ((await tx.jobSearch.count({ where: { userId, createdAt: { gt: yesterday } } })) >= DAILY_LIMIT) {
        throw new HttpException(`You can run ${DAILY_LIMIT} searches a day`, 429);
      }
      const earlier = { userId, cvId: cv.id, source: "cv" };
      const runs = input.source === "cv" ? planTasks(input, await tx.jobSearch.count({ where: earlier })) : undefined;
      // The database allows one running search per user, even if two requests race.
      const [created] = await tx.jobSearch.createManyAndReturn({
        data: [{ ...toColumns(input), userId, cvId: cv.id, runs, scheduleId }],
        select: visibleFields,
        skipDuplicates: true,
      });
      if (!created) throw new ConflictException("Wait for your current search to finish");
      return created;
    });
    await this.queue.send("search", { userId, searchId: search.id });
    return search;
  }
}

async function closeCutOff(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  await tx.jobSearch.updateMany({
    where: { userId, status: "running", createdAt: { lt: new Date(Date.now() - CUT_OFF_AFTER_MS) } },
    data: { status: "failed", error: "The search was cut off. Please try again.", finishedAt: new Date() },
  });
}
