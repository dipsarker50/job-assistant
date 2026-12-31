import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { readFileType } from "../../../common/file-type.js";
import { UserDatabase } from "../../../database/user-database.service.js";
import { CompilerService } from "../compiler.service.js";
import { CvFilesService, type NewCvFile, PHOTO } from "../cv-files.service.js";
import { CvsService } from "../cvs.service.js";
import type { Contact, ImportTextDto, Profile, SaveDesignDto, SaveDetailsDto } from "../dto/cv.dto.js";
import { buildCv } from "./build.js";
import { cleanText, readContact } from "./read-text.js";
import type { Design } from "./styles.js";

const FIRST_DESIGN: Design = "classic";
const NO_FACTS: Profile = { skills: [], experience: [], education: [], projects: [], other: [] };

type Details = { design: Design; contact: Contact; profile: Profile; showPhoto: boolean };

/** CVs that came as a PDF, Word file or text. They are written from their facts in one of our designs. */
@Injectable()
export class DesignsService {
  constructor(
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(CvsService) private readonly cvs: CvsService,
    @Inject(CvFilesService) private readonly files: CvFilesService,
    @Inject(CompilerService) private readonly compiler: CompilerService,
  ) {}

  async importFile(userId: string, name: string, content: unknown) {
    if (!Buffer.isBuffer(content) || content.length === 0) throw new BadRequestException("The file is empty");
    const contentType = readFileType(name, content);
    const type = contentType === "application/pdf" ? "pdf" : contentType?.includes("wordprocessing") ? "docx" : null;
    if (!contentType || !type) throw new BadRequestException("Choose a PDF or Word (.docx) file");
    await this.cvs.checkCvLimit(userId);
    const file = new Uint8Array(content);
    const text = await this.compiler.readText(userId, type, file);
    const title = name.replace(/\.[^.]+$/, "").trim().slice(0, 100) || "My CV";
    return this.create(userId, title, text, [{ kind: "original", name, contentType, content: file }]);
  }

  async importText(userId: string, { name, text }: ImportTextDto) {
    await this.cvs.checkCvLimit(userId);
    return this.create(userId, name, text, []);
  }

  /** Saves what AI read. The user must check and confirm it before use. */
  async saveRead(
    userId: string,
    cvId: string,
    profile: Profile,
    read: Pick<Contact, "headline" | "place" | "summary">,
  ) {
    const details = await this.details(userId, cvId);
    const { contact } = details;
    // Keeps what the user already typed.
    const filled = {
      ...contact,
      headline: contact.headline || read.headline,
      place: contact.place || read.place,
      summary: contact.summary || read.summary,
    };
    return this.save(userId, cvId, { ...details, profile, contact: filled }, null);
  }

  async saveDetails(userId: string, cvId: string, { profile, contact }: SaveDetailsDto) {
    const details = await this.details(userId, cvId);
    return this.save(userId, cvId, { ...details, profile, contact }, new Date());
  }

  /** Changes only the look, so the facts stay confirmed. */
  async saveDesign(userId: string, cvId: string, { design, showPhoto }: SaveDesignDto) {
    return this.save(userId, cvId, { ...(await this.details(userId, cvId)), design, showPhoto });
  }

  /** Makes the PDF again after the pictures changed. */
  async rebuild(userId: string, cvId: string) {
    const details = await this.find(userId, cvId);
    if (details) {
      const before = await this.cvs.latest(userId, cvId);
      await this.save(userId, cvId, details);
      const after = await this.cvs.latest(userId, cvId);
      if (after.id !== before.id) return { number: after.number, error: after.error };
      // The same LaTeX with another photo still needs a new PDF.
    }
    const { number, error } = await this.cvs.rebuild(userId, cvId);
    return { number, error };
  }

  private async create(userId: string, name: string, raw: string, files: NewCvFile[]) {
    const text = cleanText(raw);
    const { contact } = readContact(text);
    const source = buildCv(FIRST_DESIGN, contact, NO_FACTS, null);
    const compiled = await this.compiler.compile(userId, source);
    return this.cvs.insert(userId, { name, design: FIRST_DESIGN, contact }, source, compiled, [
      ...files,
      { kind: "text", name: "cv.txt", contentType: "text/plain", content: new TextEncoder().encode(text) },
    ]);
  }

  private async save(
    userId: string,
    cvId: string,
    { design, contact, profile, showPhoto }: Details,
    /** Left out: the facts stay confirmed or not, as they are. */
    profileConfirmedAt?: Date | null,
  ) {
    const hasPhoto = (await this.files.pictures(userId, cvId)).some(({ name }) => name === PHOTO);
    const source = buildCv(design, contact, profile, showPhoto && hasPhoto ? PHOTO : null);
    const previous = await this.cvs.latest(userId, cvId);
    const changes = { design, contact, profile, showPhoto, profileConfirmedAt };
    if (source !== previous.source) {
      await this.cvs.addVersion(userId, cvId, previous, source, changes);
    } else {
      await this.database.run(userId, (tx) =>
        tx.cv.update({ where: { id: cvId, userId }, data: changes, select: { id: true } }),
      );
    }
    return this.database.run(userId, (tx) =>
      tx.cv.findFirst({
        where: { id: cvId, userId },
        select: { profile: true, contact: true, profileConfirmedAt: true, design: true, showPhoto: true },
      }),
    );
  }

  private async details(userId: string, cvId: string): Promise<Details> {
    const details = await this.find(userId, cvId);
    if (!details) throw new BadRequestException("This CV has its own LaTeX design");
    return details;
  }

  /** Null for a CV with its own LaTeX. */
  private async find(userId: string, cvId: string): Promise<Details | null> {
    const cv = await this.database.run(userId, (tx) =>
      tx.cv.findFirst({
        where: { id: cvId, userId },
        select: { design: true, contact: true, profile: true, showPhoto: true },
      }),
    );
    if (!cv) throw new NotFoundException("CV not found");
    if (!cv.design) return null;
    // Only this service and CvsService.insert write these columns, always in these shapes.
    return {
      design: cv.design as Design,
      contact: cv.contact as Contact,
      profile: (cv.profile as Profile | null) ?? NO_FACTS,
      showPhoto: cv.showPhoto,
    };
  }
}
