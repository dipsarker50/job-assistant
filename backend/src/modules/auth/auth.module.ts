import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ENV, type Env } from "../../config/env.js";
import { AuthDatabase } from "../../database/auth-database.service.js";
import { MailModule } from "../mail/mail.module.js";
import { MailService } from "../mail/mail.service.js";
import { AUTH, createAuth } from "./auth.config.js";
import { OriginGuard } from "./origin.guard.js";
import { SessionGuard } from "./session.guard.js";

@Module({
  imports: [MailModule],
  providers: [
    {
      provide: AUTH,
      inject: [ENV, AuthDatabase, MailService],
      useFactory: (env: Env, database: AuthDatabase, mail: MailService) =>
        createAuth(env, database.prisma, mail),
    },
    // Applied to every route: new features are private unless marked @Public().
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AUTH],
})
export class AuthModule {}
