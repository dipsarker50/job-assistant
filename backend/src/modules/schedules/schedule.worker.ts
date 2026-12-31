import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import { SchedulesService } from "./schedules.service.js";

const CHECK_EVERY_MS = 15_000;

/** Looks for daily searches that are due, also those missed while the computer was off. */
@Injectable()
export class ScheduleWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(ScheduleWorker.name);
  private timer?: NodeJS.Timeout;
  private stopped = false;

  constructor(
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(SchedulesService) private readonly schedules: SchedulesService,
  ) {}

  onApplicationBootstrap(): void {
    void this.check();
  }

  onApplicationShutdown(): void {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private async check(): Promise<void> {
    try {
      for (const { id, userId } of await this.database.findDueSchedules()) {
        await this.schedules.runDue(userId, id).catch((problem: unknown) => {
          if (!(problem instanceof ConflictException)) this.report(problem);
        });
      }
    } catch (problem) {
      this.report(problem);
    }
    if (!this.stopped) this.timer = setTimeout(() => void this.check(), CHECK_EVERY_MS);
  }

  private report(problem: unknown): void {
    this.logger.error(`Daily search failed: ${problem instanceof Error ? problem.name : "unknown"}`);
  }
}
