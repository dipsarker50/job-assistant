import { Module } from "@nestjs/common";
import { CredentialsModule } from "../credentials/credentials.module.js";
import { CvsModule } from "../cvs/cvs.module.js";
import { ApifyService } from "./apify.service.js";
import { SearchesController } from "./searches.controller.js";
import { SearchesService } from "./searches.service.js";

@Module({
  imports: [CredentialsModule, CvsModule],
  controllers: [SearchesController],
  providers: [SearchesService, ApifyService],
  exports: [ApifyService, SearchesService],
})
export class SearchesModule {}
