import { Body, Controller, Delete, HttpCode, Inject, Post } from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { AlertEmailService } from "./alert-email.service.js";
import { type AlertCodeDto, type AlertEmailDto, alertCodeSchema, alertEmailSchema } from "./dto/alert-email.dto.js";

@Controller("settings/alert-email")
export class AlertEmailController {
  constructor(@Inject(AlertEmailService) private readonly alertEmail: AlertEmailService) {}

  @Post()
  @HttpCode(204)
  request(@CurrentUserId() userId: string, @Body(new ZodPipe(alertEmailSchema)) { email }: AlertEmailDto) {
    return this.alertEmail.request(userId, email);
  }

  @Post("confirm")
  @HttpCode(204)
  confirm(@CurrentUserId() userId: string, @Body(new ZodPipe(alertCodeSchema)) { code }: AlertCodeDto) {
    return this.alertEmail.confirm(userId, code);
  }

  @Post("test")
  @HttpCode(204)
  test(@CurrentUserId() userId: string) {
    return this.alertEmail.sendTest(userId);
  }

  /** Back to the login email. */
  @Delete()
  @HttpCode(204)
  remove(@CurrentUserId() userId: string) {
    return this.alertEmail.remove(userId);
  }
}
