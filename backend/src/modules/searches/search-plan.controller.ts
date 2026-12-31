import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { idSchema } from "../../common/id.schema.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { type SearchPlan, searchPlanSchema } from "./dto/search.dto.js";
import { SearchPlanService } from "./search-plan.service.js";

const id = new ZodPipe(idSchema);

@Controller("cvs/:id/search-plan")
export class SearchPlanController {
  constructor(@Inject(SearchPlanService) private readonly plans: SearchPlanService) {}

  @Get()
  get(@CurrentUserId() userId: string, @Param("id", id) cvId: string) {
    return this.plans.get(userId, cvId);
  }

  /** Asks AI for job titles and skills. Nothing is saved yet. */
  @Post()
  @HttpCode(200)
  suggest(@CurrentUserId() userId: string, @Param("id", id) cvId: string) {
    return this.plans.suggest(userId, cvId);
  }

  @Put()
  @HttpCode(204)
  save(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Body(new ZodPipe(searchPlanSchema)) body: SearchPlan,
  ) {
    return this.plans.save(userId, cvId, body);
  }
}
