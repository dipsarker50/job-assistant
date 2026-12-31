import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module.js";
import { CredentialsModule } from "../credentials/credentials.module.js";
import { CvsModule } from "../cvs/cvs.module.js";
import { ApifyService } from "./apify.service.js";
import { SearchPlanController } from "./search-plan.controller.js";
import { SearchPlanService } from "./search-plan.service.js";
import { SearchesController } from "./searches.controller.js";
import { SearchesService } from "./searches.service.js";

@Module({
  imports: [AiModule, CredentialsModule, CvsModule],
  controllers: [SearchesController, SearchPlanController],
  providers: [SearchesService, SearchPlanService, ApifyService],
  exports: [ApifyService, SearchesService],
})
export class SearchesModule {}
