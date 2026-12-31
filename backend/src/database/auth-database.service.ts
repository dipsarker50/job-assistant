import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { ENV, type Env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

/** Login tables only. Used by the auth module, and to look up where to send alerts. */
@Injectable()
export class AuthDatabase implements OnModuleDestroy {
  readonly prisma: PrismaClient;

  constructor(@Inject(ENV) env: Env) {
    this.prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: env.AUTH_DATABASE_URL }),
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
