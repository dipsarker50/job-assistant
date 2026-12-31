import { Module } from "@nestjs/common";
import { ConfigModule } from "./config/config.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { CvsModule } from "./modules/cvs/cvs.module.js";
import { DocumentsModule } from "./modules/documents/documents.module.js";
import { WritingWorker } from "./modules/documents/writing.worker.js";
import { JobsModule } from "./modules/jobs/jobs.module.js";
import { ScoringWorker } from "./modules/jobs/scoring.worker.js";
import { AlertWorker } from "./modules/schedules/alert.worker.js";
import { ScheduleWorker } from "./modules/schedules/schedule.worker.js";
import { SchedulesModule } from "./modules/schedules/schedules.module.js";
import { CvSearchService } from "./modules/searches/cv-search.service.js";
import { SearchWorker } from "./modules/searches/search.worker.js";
import { SearchesModule } from "./modules/searches/searches.module.js";
import { SettingsModule } from "./modules/settings/settings.module.js";
import { QueueModule } from "./queue/queue.module.js";

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    QueueModule,
    CvsModule,
    DocumentsModule,
    JobsModule,
    SchedulesModule,
    SearchesModule,
    SettingsModule,
  ],
  providers: [SearchWorker, CvSearchService, ScoringWorker, WritingWorker, ScheduleWorker, AlertWorker],
})
export class WorkerModule {}
