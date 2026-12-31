import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import { PgBoss } from "pg-boss";
import { ENV, type Env } from "../config/env.js";

/** Messages hold only ids and counts. Never put keys, CVs or job texts in them. */
export type Messages = {
  search: { userId: string; searchId: string };
  score: { userId: string };
  /** "blindTries": earlier tries at a limit without a known end. */
  write: { userId: string; documentId: string; blindTries?: number };
  /** Emails that could not be sent the first time. */
  alert: { userId: string };
};

/** Background work, kept in Postgres so that it survives a restart. */
@Injectable()
export class QueueService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(QueueService.name);
  private readonly boss: PgBoss;

  constructor(@Inject(ENV) env: Env) {
    this.boss = new PgBoss({
      connectionString: env.APP_DATABASE_URL,
      schema: "queue",
      createSchema: false,
      schedule: false,
      // How soon work from a crashed worker is noticed.
      monitorIntervalSeconds: 15,
      superviseIntervalSeconds: 15,
      max: 4,
    });
    this.boss.on("error", (error) => this.logger.error(`Queue: ${error.message}`));
  }

  async onModuleInit(): Promise<void> {
    await this.boss.start();
    // Retries only follow a crash: expected problems are saved for the user instead.
    const options = {
      retryLimit: 2,
      retryDelay: 5,
      heartbeatSeconds: 30,
      deleteAfterSeconds: 86_400,
    };
    await this.boss.createQueue("search", { ...options, expireInSeconds: 1_800 });
    await this.boss.createQueue("write", { ...options, expireInSeconds: 1_800 });
    // "stately" with a key: at most one running and one waiting for each user.
    await this.boss.createQueue("score", { ...options, policy: "stately", expireInSeconds: 7_200 });
    await this.boss.createQueue("alert", { ...options, policy: "stately", expireInSeconds: 600 });
  }

  async send<Name extends keyof Messages>(name: Name, message: Messages[Name], startAfter?: Date): Promise<void> {
    await this.boss.send(name, message, {
      singletonKey: name === "score" || name === "alert" ? message.userId : undefined,
      startAfter,
    });
  }

  async work<Name extends keyof Messages>(
    name: Name,
    concurrency: number,
    handle: (message: Messages[Name]) => Promise<void>,
  ): Promise<void> {
    await this.boss.work<Messages[Name]>(
      name,
      { batchSize: 1, localConcurrency: concurrency, pollingIntervalSeconds: 2 },
      async ([job]) => {
        if (job) await handle(job.data);
      },
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.boss.stop({ graceful: true, timeout: 5_000 });
  }
}
