import { Body, Controller, Get, Inject, Put } from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { type UpdateSettingsDto, updateSettingsSchema } from "./dto/update-settings.dto.js";
import { SettingsService } from "./settings.service.js";

@Controller("settings")
export class SettingsController {
  constructor(@Inject(SettingsService) private readonly settings: SettingsService) {}

  @Get()
  get(@CurrentUserId() userId: string) {
    return this.settings.get(userId);
  }

  @Put()
  update(
    @CurrentUserId() userId: string,
    @Body(new ZodPipe(updateSettingsSchema)) body: UpdateSettingsDto,
  ) {
    return this.settings.update(userId, body);
  }
}
