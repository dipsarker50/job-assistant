import { Module } from "@nestjs/common";
import { MailModule } from "../mail/mail.module.js";
import { AlertEmailController } from "./alert-email.controller.js";
import { AlertEmailService } from "./alert-email.service.js";
import { SettingsController } from "./settings.controller.js";
import { SettingsService } from "./settings.service.js";

@Module({
  imports: [MailModule],
  controllers: [SettingsController, AlertEmailController],
  providers: [SettingsService, AlertEmailService],
  exports: [SettingsService, AlertEmailService],
})
export class SettingsModule {}
