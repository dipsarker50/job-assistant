import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query } from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { idSchema } from "../../common/id.schema.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import {
  type ListJobsDto,
  listJobsSchema,
  type PasteJobDto,
  pasteJobSchema,
  type ScoreJobDto,
  scoreJobSchema,
  type UpdateJobDto,
  updateJobSchema,
} from "./dto/job.dto.js";
import { JobsService } from "./jobs.service.js";

const id = new ZodPipe(idSchema);

@Controller("jobs")
export class JobsController {
  constructor(@Inject(JobsService) private readonly jobs: JobsService) {}

  @Get()
  list(@CurrentUserId() userId: string, @Query(new ZodPipe(listJobsSchema)) query: ListJobsDto) {
    return this.jobs.list(userId, query);
  }

  @Get("count")
  count(@CurrentUserId() userId: string) {
    return this.jobs.count(userId);
  }

  @Post("paste")
  paste(@CurrentUserId() userId: string, @Body(new ZodPipe(pasteJobSchema)) body: PasteJobDto) {
    return this.jobs.paste(userId, body);
  }

  @Post("retry-scores")
  @HttpCode(204)
  retryFailedScores(@CurrentUserId() userId: string) {
    return this.jobs.retryFailedScores(userId);
  }

  @Get(":id")
  get(@CurrentUserId() userId: string, @Param("id", id) jobId: string) {
    return this.jobs.get(userId, jobId);
  }

  @Put(":id")
  @HttpCode(204)
  update(
    @CurrentUserId() userId: string,
    @Param("id", id) jobId: string,
    @Body(new ZodPipe(updateJobSchema)) body: UpdateJobDto,
  ) {
    return this.jobs.update(userId, jobId, body);
  }

  @Post(":id/score")
  @HttpCode(204)
  scoreAgain(
    @CurrentUserId() userId: string,
    @Param("id", id) jobId: string,
    @Body(new ZodPipe(scoreJobSchema)) body: ScoreJobDto,
  ) {
    return this.jobs.scoreAgain(userId, jobId, body.cvId);
  }
}
