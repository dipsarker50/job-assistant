import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module.js";
import { CvsModule } from "../cvs/cvs.module.js";
import { SettingsModule } from "../settings/settings.module.js";
import { DocumentsController } from "./documents.controller.js";
import { DocumentsService } from "./documents.service.js";
import { WritingService } from "./writing.service.js";

@Module({
  imports: [AiModule, CvsModule, SettingsModule],
  controllers: [DocumentsController],
  providers: [DocumentsService, WritingService],
  exports: [WritingService],
})
export class DocumentsModule {}
