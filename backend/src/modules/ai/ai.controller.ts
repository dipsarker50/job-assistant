import { Controller, Get, Inject, Param } from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { type AiProvider, aiProviderSchema } from "../credentials/dto/save-credential.dto.js";
import { AiService } from "./ai.service.js";

@Controller("ai")
export class AiController {
  constructor(@Inject(AiService) private readonly ai: AiService) {}

  @Get("models/:provider")
  models(
    @CurrentUserId() userId: string,
    @Param("provider", new ZodPipe(aiProviderSchema)) provider: AiProvider,
  ) {
    return this.ai.listModels(userId, provider);
  }
}
