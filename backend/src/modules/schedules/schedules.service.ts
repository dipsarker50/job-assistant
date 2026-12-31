import { BadRequestException, ConflictException, HttpException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import type { SearchSchedule } from "../../generated/prisma/client.js";
import { CvsService } from "../cvs/cvs.service.js";
import type { CreateSearchDto, SearchFilters } from "../searches/dto/search.dto.js";
import { ApifyService } from "../searches/apify.service.js";
import { SearchesService } from "../searches/searches.service.js";
import { SettingsService } from "../settings/settings.service.js";
import type { SaveScheduleDto } from "./dto/schedule.dto.js";
import { nextRun } from "./next-run.js";

const MAX_SCHEDULES = 5;

const visibleFields = {
  id: true,
  cvId: true,
  source: true,
  keyword: true,
  filters: true,
  maxJobs: true,
  time: true,
  enabled: true,
  email: true,
  nextRunAt: true,
  error: true,
} as const;

@Injectable()
export class SchedulesService {
  constructor(
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(SearchesService) private readonly searches: SearchesService,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(ApifyService) private readonly apify: ApifyService,
    @Inject(CvsService) private readonly cvs: CvsService,
  ) {}

  list(userId: string) {
    return this.database.run(userId, (tx) =>
      tx.searchSchedule.findMany({
        where: { userId },
        select: {
          ...visibleFields,
          searches: {
            select: { status: true, error: true, found: true, added: true, createdAt: true },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: [{ time: "asc" }, { createdAt: "asc" }],
      }),
    );
  }

  async create(userId: string, input: SaveScheduleDto) {
    const data = await this.prepare(userId, input);
    return this.database.run(userId, async (tx) => {
      // The settings row stands in for the user, so that parallel requests wait for each other.
      await tx.$queryRaw`SELECT 1 FROM "user_settings" WHERE "user_id" = ${userId} FOR UPDATE`;
      if ((await tx.searchSchedule.count({ where: { userId } })) >= MAX_SCHEDULES) {
        throw new BadRequestException(`You can have up to ${MAX_SCHEDULES} daily searches`);
      }
      return tx.searchSchedule.create({ data: { ...data, userId }, select: { id: true } });
    });
  }

  async update(userId: string, id: string, input: SaveScheduleDto): Promise<void> {
    const data = await this.prepare(userId, input);
    await this.change(userId, id, { ...data, error: null });
  }

  /** Switching on again starts with the next time, not with the ones that were missed. */
  async switch(userId: string, id: string, enabled: boolean): Promise<void> {
    const { time } = await this.require(userId, id);
    const { timezone } = await this.settings.get(userId);
    await this.change(userId, id, { enabled, error: null, nextRunAt: nextRun(time, timezone) });
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.database.run(userId, (tx) =>
      tx.searchSchedule.deleteMany({ where: { id, userId } }),
    );
    if (count === 0) throw new NotFoundException("Daily search not found");
  }

  /** An extra run that leaves the daily time as it is. */
  async runNow(userId: string, id: string) {
    return this.searches.create(userId, toSearch(await this.require(userId, id)), id, async (tx) => {
      await tx.searchSchedule.updateMany({ where: { id, userId }, data: { error: null } });
    });
  }

  /**
   * Runs one that is due. However many days were missed, it runs once.
   * The next time is saved together with the new search, so a crash cannot start
   * (and charge for) the same run twice.
   */
  async runDue(userId: string, id: string): Promise<void> {
    // Just after a laptop wakes up there is often no internet yet. The search stays due and is tried again shortly.
    if (!(await this.apify.isReachable())) return;
    const schedule = await this.require(userId, id);
    const { timezone } = await this.settings.get(userId);
    const nextRunAt = nextRun(schedule.time, timezone);
    const isStillDue = { id, userId, enabled: true, nextRunAt: { lte: new Date() } };
    try {
      await this.searches.create(userId, toSearch(schedule), id, async (tx) => {
        const { count } = await tx.searchSchedule.updateMany({
          where: isStillDue,
          data: { nextRunAt, error: null },
        });
        if (count === 0) throw new ConflictException("Already started");
      });
    } catch (problem) {
      // Another search is running: this one stays due and is tried again shortly.
      if (problem instanceof ConflictException || !(problem instanceof HttpException)) throw problem;
      await this.database.run(userId, (tx) =>
        tx.searchSchedule.updateMany({ where: isStillDue, data: { nextRunAt, error: problem.message } }),
      );
    }
  }

  private async prepare(userId: string, input: SaveScheduleDto) {
    const { source, keyword, maxJobs, cvId, time, enabled, email, ...filters } = input;
    const cv = await this.cvs.getConfirmed(userId, cvId);
    const { timezone } = await this.settings.get(userId);
    return { source, keyword, maxJobs, time, enabled, email, filters, cvId: cv.id, nextRunAt: nextRun(time, timezone) };
  }

  private async require(userId: string, id: string): Promise<SearchSchedule> {
    const schedule = await this.database.run(userId, (tx) => tx.searchSchedule.findFirst({ where: { id, userId } }));
    if (!schedule) throw new NotFoundException("Daily search not found");
    return schedule;
  }

  private async change(userId: string, id: string, data: object): Promise<void> {
    const { count } = await this.database.run(userId, (tx) =>
      tx.searchSchedule.updateMany({ where: { id, userId }, data }),
    );
    if (count === 0) throw new NotFoundException("Daily search not found");
  }
}

function toSearch({ source, keyword, maxJobs, cvId, filters }: SearchSchedule): CreateSearchDto {
  // Only this service writes these columns, from a checked SaveScheduleDto.
  return {
    ...(filters as SearchFilters),
    source: source as CreateSearchDto["source"],
    keyword,
    maxJobs,
    cvId: cvId ?? undefined,
  };
}
