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
  Query,
  StreamableFile,
} from "@nestjs/common";
import { CurrentUserId } from "../../common/current-user.decorator.js";
import { disposition } from "../../common/disposition.js";
import { idSchema } from "../../common/id.schema.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { CvFilesService } from "./cv-files.service.js";
import { CvsService } from "./cvs.service.js";
import { DesignsService } from "./designs/designs.service.js";
import {
  type CreateCvDto,
  createCvSchema,
  type Profile,
  profileSchema,
  type ImportTextDto,
  importTextSchema,
  type SaveBlocksDto,
  type SaveDesignDto,
  type SaveDetailsDto,
  type SaveVersionDto,
  saveBlocksSchema,
  saveDesignSchema,
  saveDetailsSchema,
  saveVersionSchema,
  type UpdateCvDto,
  updateCvSchema,
} from "./dto/cv.dto.js";
import { type FileNameDto, fileNameSchema, pictureNameSchema } from "./dto/file.dto.js";
import { ProfileService } from "./profile.service.js";

const id = new ZodPipe(idSchema);

@Controller("cvs")
export class CvsController {
  constructor(
    @Inject(CvsService) private readonly cvs: CvsService,
    @Inject(CvFilesService) private readonly files: CvFilesService,
    @Inject(DesignsService) private readonly designs: DesignsService,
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

  /** The body is a PDF or Word file, sent as application/octet-stream. */
  @Post("import")
  importFile(
    @CurrentUserId() userId: string,
    @Query(new ZodPipe(fileNameSchema)) { name }: FileNameDto,
    @Body() content: unknown,
  ) {
    return this.designs.importFile(userId, name, content);
  }

  @Post("text")
  importText(@CurrentUserId() userId: string, @Body(new ZodPipe(importTextSchema)) body: ImportTextDto) {
    return this.designs.importText(userId, body);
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

  /** The PDF or Word file the user uploaded. Only ever downloaded, never opened here. */
  @Get(":id/original")
  @Header("Cache-Control", "private, no-store")
  async getOriginal(@CurrentUserId() userId: string, @Param("id", id) cvId: string) {
    const { name, content, contentType } = await this.files.original(userId, cvId);
    return new StreamableFile(content, { type: contentType, disposition: disposition("attachment", name) });
  }

  /** Adds or replaces a picture. Call "rebuild" after the last one. */
  @Put(":id/pictures/:name")
  @HttpCode(204)
  savePicture(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Param("name", new ZodPipe(pictureNameSchema)) name: string,
    @Body() content: unknown,
  ) {
    return this.files.savePicture(userId, cvId, name, content);
  }

  @Delete(":id/pictures/:name")
  @HttpCode(204)
  removePicture(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Param("name", new ZodPipe(pictureNameSchema)) name: string,
  ) {
    return this.files.removePicture(userId, cvId, name);
  }

  @Post(":id/rebuild")
  rebuild(@CurrentUserId() userId: string, @Param("id", id) cvId: string) {
    return this.designs.rebuild(userId, cvId);
  }

  /** Facts and contact details of a CV with one of our designs. */
  @Put(":id/details")
  saveDetails(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Body(new ZodPipe(saveDetailsSchema)) body: SaveDetailsDto,
  ) {
    return this.designs.saveDetails(userId, cvId, body);
  }

  @Put(":id/design")
  saveDesign(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Body(new ZodPipe(saveDesignSchema)) body: SaveDesignDto,
  ) {
    return this.designs.saveDesign(userId, cvId, body);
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
    return this.cvs.confirmProfile(userId, cvId, body);
  }
}
