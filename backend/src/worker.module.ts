import { Module } from "@nestjs/common";
import { ConfigModule } from "./config/config.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { JobsModule } from "./modules/jobs/jobs.module.js";
import { ScoringWorker } from "./modules/jobs/scoring.worker.js";
import { SearchWorker } from "./modules/searches/search.worker.js";
import { SearchesModule } from "./modules/searches/searches.module.js";
import { QueueModule } from "./queue/queue.module.js";

@Module({
  imports: [ConfigModule, DatabaseModule, QueueModule, JobsModule, SearchesModule],
  providers: [SearchWorker, ScoringWorker],
})
export class WorkerModule {}
