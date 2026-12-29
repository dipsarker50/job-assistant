import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module.js";
import { CvsModule } from "../cvs/cvs.module.js";
import { SettingsModule } from "../settings/settings.module.js";
import { JobsController } from "./jobs.controller.js";
import { JobsService } from "./jobs.service.js";
import { ScoringService } from "./scoring.service.js";

@Module({
  imports: [AiModule, CvsModule, SettingsModule],
  controllers: [JobsController],
  providers: [JobsService, ScoringService],
  exports: [JobsService, ScoringService],
})
export class JobsModule {}
