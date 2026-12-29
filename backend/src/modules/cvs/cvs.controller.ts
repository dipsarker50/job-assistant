import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  StreamableFile,
} from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { idSchema } from "../../common/id.schema.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { CvsService } from "./cvs.service.js";
import {
  type CreateCvDto,
  createCvSchema,
  type Profile,
  profileSchema,
  type SaveBlocksDto,
  type SaveVersionDto,
  saveBlocksSchema,
  saveVersionSchema,
  type UpdateCvDto,
  updateCvSchema,
} from "./dto/cv.dto.js";
import { ProfileService } from "./profile.service.js";

const id = new ZodPipe(idSchema);

@Controller("cvs")
export class CvsController {
  constructor(
    @Inject(CvsService) private readonly cvs: CvsService,
    @Inject(ProfileService) private readonly profiles: ProfileService,
  ) {}

  @Get()
  list(@CurrentUserId() userId: string) {
    return this.cvs.list(userId);
  }

  @Post()
  create(@CurrentUserId() userId: string, @Body(new ZodPipe(createCvSchema)) body: CreateCvDto) {
    return this.cvs.create(userId, body);
  }

  @Get(":id")
  get(@CurrentUserId() userId: string, @Param("id", id) cvId: string) {
    return this.cvs.get(userId, cvId);
  }

  @Put(":id")
  update(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Body(new ZodPipe(updateCvSchema)) body: UpdateCvDto,
  ) {
    return this.cvs.update(userId, cvId, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUserId() userId: string, @Param("id", id) cvId: string) {
    return this.cvs.remove(userId, cvId);
  }

  @Post(":id/versions")
  saveVersion(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Body(new ZodPipe(saveVersionSchema)) body: SaveVersionDto,
  ) {
    return this.cvs.saveVersion(userId, cvId, body.source);
  }

  @Get(":id/versions/:versionId")
  getVersion(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Param("versionId", id) versionId: string,
  ) {
    return this.cvs.getSource(userId, cvId, versionId);
  }

  @Get(":id/versions/:versionId/pdf")
  @Header("Cache-Control", "private, no-store")
  @Header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'self'")
  async getPdf(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Param("versionId", id) versionId: string,
  ) {
    const pdf = await this.cvs.getPdf(userId, cvId, versionId);
    return new StreamableFile(pdf, { type: "application/pdf", disposition: 'inline; filename="cv.pdf"' });
  }

  @Put(":id/blocks")
  saveBlocks(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Body(new ZodPipe(saveBlocksSchema)) body: SaveBlocksDto,
  ) {
    return this.cvs.saveBlocks(userId, cvId, body);
  }

  @Post(":id/profile/extract")
  extractProfile(@CurrentUserId() userId: string, @Param("id", id) cvId: string) {
    return this.profiles.extract(userId, cvId);
  }

  @Put(":id/profile")
  confirmProfile(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Body(new ZodPipe(profileSchema)) body: Profile,
  ) {
    return this.cvs.saveProfile(userId, cvId, body, true);
  }
}
