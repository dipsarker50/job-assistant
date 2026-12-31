import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { idSchema } from "../../common/id.schema.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import {
  type SaveScheduleDto,
  type SwitchScheduleDto,
  saveScheduleSchema,
  switchScheduleSchema,
} from "./dto/schedule.dto.js";
import { SchedulesService } from "./schedules.service.js";

const id = new ZodPipe(idSchema);

@Controller("schedules")
export class SchedulesController {
  constructor(@Inject(SchedulesService) private readonly schedules: SchedulesService) {}

  @Get()
  list(@CurrentUserId() userId: string) {
    return this.schedules.list(userId);
  }

  @Post()
  create(@CurrentUserId() userId: string, @Body(new ZodPipe(saveScheduleSchema)) body: SaveScheduleDto) {
    return this.schedules.create(userId, body);
  }

  @Put(":id")
  @HttpCode(204)
  update(
    @CurrentUserId() userId: string,
    @Param("id", id) scheduleId: string,
    @Body(new ZodPipe(saveScheduleSchema)) body: SaveScheduleDto,
  ) {
    return this.schedules.update(userId, scheduleId, body);
  }

  @Put(":id/enabled")
  @HttpCode(204)
  switch(
    @CurrentUserId() userId: string,
    @Param("id", id) scheduleId: string,
    @Body(new ZodPipe(switchScheduleSchema)) { enabled }: SwitchScheduleDto,
  ) {
    return this.schedules.switch(userId, scheduleId, enabled);
  }

  @Post(":id/run")
  runNow(@CurrentUserId() userId: string, @Param("id", id) scheduleId: string) {
    return this.schedules.runNow(userId, scheduleId);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUserId() userId: string, @Param("id", id) scheduleId: string) {
    return this.schedules.remove(userId, scheduleId);
  }
}
