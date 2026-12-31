import { Module } from "@nestjs/common";
import { CvsModule } from "../cvs/cvs.module.js";
import { MailModule } from "../mail/mail.module.js";
import { SearchesModule } from "../searches/searches.module.js";
import { SettingsModule } from "../settings/settings.module.js";
import { AlertsService } from "./alerts.service.js";
import { SchedulesController } from "./schedules.controller.js";
import { SchedulesService } from "./schedules.service.js";

@Module({
  imports: [CvsModule, MailModule, SearchesModule, SettingsModule],
  controllers: [SchedulesController],
  providers: [SchedulesService, AlertsService],
  exports: [SchedulesService, AlertsService],
})
export class SchedulesModule {}
