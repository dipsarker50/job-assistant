import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { readFileType } from "../../common/file-type.js";
import { CompilerService } from "./compiler.service.js";
import type { NewCvFile } from "./cv-files.service.js";
import { CvsService } from "./cvs.service.js";
import type { ImportTextDto } from "./dto/cv.dto.js";
import { cleanText } from "./read-text.js";

/** CVs that came as a PDF, Word file or text. We read their facts and never change the file. */
@Injectable()
export class UploadsService {
  constructor(
    @Inject(CvsService) private readonly cvs: CvsService,
    @Inject(CompilerService) private readonly compiler: CompilerService,
  ) {}

  async importFile(userId: string, name: string, content: unknown) {
    if (!Buffer.isBuffer(content) || content.length === 0) throw new BadRequestException("The file is empty");
    const contentType = readFileType(name, content);
    const type = contentType === "application/pdf" ? "pdf" : contentType?.includes("wordprocessing") ? "docx" : null;
    if (!contentType || !type) throw new BadRequestException("Choose a PDF or Word (.docx) file");
    await this.cvs.checkCvLimit(userId);
    const file = new Uint8Array(content);
    const text = cleanText(await this.compiler.readText(userId, type, file));
    const title = name.replace(/\.[^.]+$/, "").trim().slice(0, 100) || "My CV";
    return this.cvs.insertFile(userId, title, [{ kind: "original", name, contentType, content: file }, asFile(text)]);
  }

  async importText(userId: string, { name, text }: ImportTextDto) {
    await this.cvs.checkCvLimit(userId);
    return this.cvs.insertFile(userId, name, [asFile(cleanText(text))]);
  }
}

const asFile = (text: string): NewCvFile => ({
  kind: "text",
  name: "cv.txt",
  contentType: "text/plain",
  content: new TextEncoder().encode(text),
});
