import { Module } from "@nestjs/common";
import { ConfigModule } from "./config/config.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { AiModule } from "./modules/ai/ai.module.js";
import { CredentialsModule } from "./modules/credentials/credentials.module.js";
import { CvsModule } from "./modules/cvs/cvs.module.js";
import { DocumentsModule } from "./modules/documents/documents.module.js";
import { JobsModule } from "./modules/jobs/jobs.module.js";
import { SchedulesModule } from "./modules/schedules/schedules.module.js";
import { SearchesModule } from "./modules/searches/searches.module.js";
import { QueueModule } from "./queue/queue.module.js";
import { HealthController } from "./modules/health/health.controller.js";
import { SettingsModule } from "./modules/settings/settings.module.js";

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    QueueModule,
    AuthModule,
    AiModule,
    CredentialsModule,
    CvsModule,
    DocumentsModule,
    JobsModule,
    SchedulesModule,
    SearchesModule,
    SettingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
