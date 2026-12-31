import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module.js";
import { CompilerService } from "./compiler.service.js";
import { CvsController } from "./cvs.controller.js";
import { CvsService } from "./cvs.service.js";
import { CvFilesService } from "./cv-files.service.js";
import { ProfileService } from "./profile.service.js";
import { UploadsService } from "./uploads.service.js";

@Module({
  imports: [AiModule],
  controllers: [CvsController],
  providers: [CvsService, CompilerService, CvFilesService, ProfileService, UploadsService],
  exports: [CvsService, CvFilesService, CompilerService],
})
export class CvsModule {}
