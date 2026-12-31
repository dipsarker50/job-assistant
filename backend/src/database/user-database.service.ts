import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { ENV, type Env } from "../config/env.js";
import { type Prisma, PrismaClient } from "../generated/prisma/client.js";

/**
 * The only way feature code reaches user-owned tables.
 *
 * Every call runs in a transaction that tells Postgres who the user is.
 * Row-level security then hides all other users' rows, even if a query
 * forgets to filter by user.
 */
@Injectable()
export class UserDatabase implements OnModuleDestroy {
  private readonly prisma: PrismaClient;

  constructor(@Inject(ENV) env: Env) {
    this.prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: env.APP_DATABASE_URL }),
    });
  }

  run<T>(userId: string, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.user_id', ${userId}, true)`;
      return work(tx);
    });
  }

  /**
   * The only question asked across all users. A database function answers it with
   * ids alone. Everything after that goes through run().
   */
  findDueSchedules(): Promise<{ id: string; userId: string }[]> {
    return this.prisma.$queryRaw`SELECT "id", "user_id" AS "userId" FROM due_schedules()`;
  }

  async ping(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
