import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Put } from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { CredentialsService } from "./credentials.service.js";
import {
  type Provider,
  providerSchema,
  type SaveCredentialDto,
  saveCredentialSchema,
} from "./dto/save-credential.dto.js";

@Controller("credentials")
export class CredentialsController {
  constructor(@Inject(CredentialsService) private readonly credentials: CredentialsService) {}

  @Get()
  list(@CurrentUserId() userId: string) {
    return this.credentials.list(userId);
  }

  @Put(":provider")
  save(
    @CurrentUserId() userId: string,
    @Param("provider", new ZodPipe(providerSchema)) provider: Provider,
    @Body(new ZodPipe(saveCredentialSchema)) body: SaveCredentialDto,
  ) {
    return this.credentials.save(userId, provider, body.secret);
  }

  @Delete(":provider")
  @HttpCode(204)
  remove(
    @CurrentUserId() userId: string,
    @Param("provider", new ZodPipe(providerSchema)) provider: Provider,
  ) {
    return this.credentials.remove(userId, provider);
  }
}
