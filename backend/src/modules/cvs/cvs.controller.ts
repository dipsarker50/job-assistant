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
import {
  type CreateCvDto,
  createCvSchema,
  type FindPhotosDto,
  findPhotosSchema,
  type Profile,
  profileSchema,
  type ImportTextDto,
  importTextSchema,
  type SaveBlocksDto,
  type SaveVersionDto,
  saveBlocksSchema,
  saveVersionSchema,
  type UpdateCvDto,
  updateCvSchema,
} from "./dto/cv.dto.js";
import { type FileNameDto, fileNameSchema, photoNumberSchema } from "./dto/file.dto.js";
import { findPhotos } from "./latex/photos.js";
import { ProfileService } from "./profile.service.js";
import { UploadsService } from "./uploads.service.js";

const id = new ZodPipe(idSchema);

@Controller("cvs")
export class CvsController {
  constructor(
    @Inject(CvsService) private readonly cvs: CvsService,
    @Inject(CvFilesService) private readonly files: CvFilesService,
    @Inject(ProfileService) private readonly profiles: ProfileService,
    @Inject(UploadsService) private readonly uploads: UploadsService,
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
    return this.uploads.importFile(userId, name, content);
  }

  @Post("text")
  importText(@CurrentUserId() userId: string, @Body(new ZodPipe(importTextSchema)) body: ImportTextDto) {
    return this.uploads.importText(userId, body);
  }

  /** The photos that LaTeX code asks for, before it is saved. */
  @Post("photos")
  @HttpCode(200)
  findPhotos(@Body(new ZodPipe(findPhotosSchema)) { source }: FindPhotosDto) {
    return findPhotos(source).map(({ path }) => ({ path }));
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

  /** The PDF or Word file the user uploaded, unchanged. A PDF can be shown beside its facts. */
  @Get(":id/original")
  @Header("Cache-Control", "private, no-store")
  @Header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'self'")
  async getOriginal(@CurrentUserId() userId: string, @Param("id", id) cvId: string) {
    const { name, content, contentType } = await this.files.original(userId, cvId);
    const show = contentType === "application/pdf" ? "inline" : "attachment";
    return new StreamableFile(content, { type: contentType, disposition: disposition(show, name) });
  }

  /** The body is a JPG or PNG. Its path is written into the LaTeX code. */
  @Put(":id/photos/:number")
  setPhoto(
    @CurrentUserId() userId: string,
    @Param("id", id) cvId: string,
    @Param("number", new ZodPipe(photoNumberSchema)) number: number,
    @Body() content: unknown,
  ) {
    return this.cvs.setPhoto(userId, cvId, number, content);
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
