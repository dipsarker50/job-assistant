import { Body, Controller, Get, HttpCode, Inject, Post } from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { ApifyService } from "./apify.service.js";
import { type CreateSearchDto, createSearchSchema } from "./dto/search.dto.js";
import { SearchesService } from "./searches.service.js";

@Controller("searches")
export class SearchesController {
  constructor(
    @Inject(SearchesService) private readonly searches: SearchesService,
    @Inject(ApifyService) private readonly apify: ApifyService,
  ) {}

  @Get()
  list(@CurrentUserId() userId: string) {
    return this.searches.list(userId);
  }

  @Get("check-key")
  @HttpCode(204)
  checkKey(@CurrentUserId() userId: string) {
    return this.apify.checkKey(userId);
  }

  @Post()
  create(@CurrentUserId() userId: string, @Body(new ZodPipe(createSearchSchema)) body: CreateSearchDto) {
    return this.searches.create(userId, body);
  }
}
