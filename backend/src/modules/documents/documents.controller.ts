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
import { idSchema } from "../../common/id.schema.js";
import { ZodPipe } from "../../common/zod.pipe.js";
import { DocumentsService } from "./documents.service.js";
import {
  type ApproveCvDto,
  type ApproveLetterDto,
  approveCvSchema,
  approveLetterSchema,
  type CreateCvDocumentDto,
  type CreateLetterDto,
  createCvDocumentSchema,
  createLetterSchema,
  type UploadDto,
  uploadSchema,
} from "./dto/document.dto.js";

const id = new ZodPipe(idSchema);

@Controller()
export class DocumentsController {
  constructor(@Inject(DocumentsService) private readonly documents: DocumentsService) {}

  @Get("jobs/:jobId/documents")
  list(@CurrentUserId() userId: string, @Param("jobId", id) jobId: string) {
    return this.documents.list(userId, jobId);
  }

  @Post("jobs/:jobId/documents/cv")
  createCv(
    @CurrentUserId() userId: string,
    @Param("jobId", id) jobId: string,
    @Body(new ZodPipe(createCvDocumentSchema)) body: CreateCvDocumentDto,
  ) {
    return this.documents.createCv(userId, jobId, body);
  }

  @Post("jobs/:jobId/documents/letter")
  createLetter(
    @CurrentUserId() userId: string,
    @Param("jobId", id) jobId: string,
    @Body(new ZodPipe(createLetterSchema)) body: CreateLetterDto,
  ) {
    return this.documents.createLetter(userId, jobId, body);
  }

  /** The body is the file itself, sent as application/octet-stream. */
  @Post("jobs/:jobId/documents/upload")
  upload(
    @CurrentUserId() userId: string,
    @Param("jobId", id) jobId: string,
    @Query(new ZodPipe(uploadSchema)) { name }: UploadDto,
    @Body() content: unknown,
  ) {
    return this.documents.upload(userId, jobId, name, content);
  }

  @Get("documents/:id")
  get(@CurrentUserId() userId: string, @Param("id", id) documentId: string) {
    return this.documents.get(userId, documentId);
  }

  @Put("documents/:id/cv")
  @HttpCode(204)
  approveCv(
    @CurrentUserId() userId: string,
    @Param("id", id) documentId: string,
    @Body(new ZodPipe(approveCvSchema)) body: ApproveCvDto,
  ) {
    return this.documents.approveCv(userId, documentId, body);
  }

  @Put("documents/:id/letter")
  @HttpCode(204)
  approveLetter(
    @CurrentUserId() userId: string,
    @Param("id", id) documentId: string,
    @Body(new ZodPipe(approveLetterSchema)) body: ApproveLetterDto,
  ) {
    return this.documents.approveLetter(userId, documentId, body);
  }

  /** Our own PDFs open in the browser. Uploaded files are only ever downloaded. */
  @Get("documents/:id/file")
  @Header("Cache-Control", "private, no-store")
  @Header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'self'")
  async getFile(@CurrentUserId() userId: string, @Param("id", id) documentId: string) {
    const { kind, name, content, contentType } = await this.documents.getFile(userId, documentId);
    const isUpload = kind === "upload";
    return new StreamableFile(content, {
      type: contentType,
      disposition: disposition(isUpload ? "attachment" : "inline", isUpload ? name : `${name}.pdf`),
    });
  }

  @Get("documents/:id/latex")
  @Header("Cache-Control", "private, no-store")
  async getLatex(@CurrentUserId() userId: string, @Param("id", id) documentId: string) {
    const { name, latex } = await this.documents.getLatex(userId, documentId);
    return new StreamableFile(Buffer.from(latex), {
      type: "application/x-tex",
      disposition: disposition("attachment", `${name}.tex`),
    });
  }

  @Delete("documents/:id")
  @HttpCode(204)
  remove(@CurrentUserId() userId: string, @Param("id", id) documentId: string) {
    return this.documents.remove(userId, documentId);
  }
}

/** Names can hold any letters, so send a safe version and the exact one. */
function disposition(kind: "inline" | "attachment", name: string): string {
  const exact = encodeURIComponent(name).replace(/['()*]/g, (sign) => `%${sign.charCodeAt(0).toString(16)}`);
  return `${kind}; filename="${name.replace(/[^\w .-]/g, "_")}"; filename*=UTF-8''${exact}`;
}
