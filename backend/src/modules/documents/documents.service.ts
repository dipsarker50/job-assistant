import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { readFileType } from "../../common/file-type.js";
import { UserDatabase } from "../../database/user-database.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { QueueService } from "../../queue/queue.service.js";
import { CvFilesService, requireStorage } from "../cvs/cv-files.service.js";
import { CvsService } from "../cvs/cvs.service.js";
import { CompilerService, type Picture } from "../cvs/compiler.service.js";
import { applyChanges, type CvDraft, type CvRequest, type LetterDraft, type LetterRequest } from "./draft.js";
import type {
  ApproveCvDto,
  ApproveLetterDto,
  CreateCvDocumentDto,
  CreateLetterDto,
} from "./dto/document.dto.js";
import { letterToLatex } from "./letter.js";

const MAX_PER_JOB = 20;
/** Longer than the worker ever needs, so the work was lost. */
const GIVE_UP_MS = 45 * 60_000;
/** The same for one that waits for an AI limit. WritingWorker gives up after a day. */
const GIVE_UP_WAITING_MS = 25 * 60 * 60_000;

const listFields = {
  id: true,
  kind: true,
  name: true,
  status: true,
  error: true,
  size: true,
  approvedAt: true,
  createdAt: true,
} as const;

@Injectable()
export class DocumentsService {
  constructor(
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(CvsService) private readonly cvs: CvsService,
    @Inject(CvFilesService) private readonly files: CvFilesService,
    @Inject(CompilerService) private readonly compiler: CompilerService,
  ) {}

  async list(userId: string, jobId: string) {
    return this.database.run(userId, async (tx) => {
      await this.requireJob(tx, userId, jobId);
      await giveUpOnLost(tx, userId);
      return tx.document.findMany({ where: { userId, jobId }, select: listFields, orderBy: { createdAt: "desc" } });
    });
  }

  async get(userId: string, id: string) {
    const document = await this.database.run(userId, async (tx) => {
      await giveUpOnLost(tx, userId);
      return tx.document.findFirst({
        where: { id, userId },
        select: { ...listFields, draft: true, job: { select: { id: true, title: true, company: true } } },
      });
    });
    if (!document) throw new NotFoundException("Document not found");
    return document;
  }

  /** Starts writing CV changes for a job. */
  async createCv(userId: string, jobId: string, input: CreateCvDocumentDto) {
    const cv = await this.cvs.getConfirmed(userId, input.cvId);
    const { source, blocks, error } = await this.cvs.latest(userId, cv.id);
    if (error) throw new UnprocessableEntityException(`Fix the LaTeX mistake in "${cv.name}" first`);
    const wanted = input.blockIds && new Set(input.blockIds);
    const chosen = blocks.filter((block) => (wanted ? wanted.has(block.id) : block.editable));
    if (chosen.length === 0) {
      throw new UnprocessableEntityException(`Choose which parts of "${cv.name}" may change first`);
    }
    const request: CvRequest = { mode: input.mode ?? cv.tailorMode, blocks: chosen };
    return this.start(userId, jobId, {
      kind: "cv",
      cvId: cv.id,
      source,
      request,
    });
  }

  async createLetter(userId: string, jobId: string, { cvId, name }: CreateLetterDto) {
    const cv = await this.cvs.getConfirmed(userId, cvId);
    const request: LetterRequest = { name };
    return this.start(userId, jobId, { kind: "letter", cvId: cv.id, request });
  }

  async upload(userId: string, jobId: string, name: string, content: unknown) {
    if (!Buffer.isBuffer(content) || content.length === 0) throw new BadRequestException("The file is empty");
    const contentType = readFileType(name, content);
    if (!contentType) throw new BadRequestException("Upload a PDF, Word (.docx), PNG or JPG file");
    return this.database.run(userId, async (tx) => {
      await this.requireRoom(tx, userId, jobId, content.length);
      return tx.document.create({
        data: {
          userId,
          jobId,
          name,
          contentType,
          kind: "upload",
          status: "ready",
          content: new Uint8Array(content),
          size: content.length,
        },
        select: { id: true },
      });
    });
  }

  /** Builds the final CV from the changes the user accepted. */
  async approveCv(userId: string, id: string, { accept }: ApproveCvDto): Promise<void> {
    const { cvId, source, draft } = await this.requireDraft(userId, id, "cv");
    // Only WritingWorker and this method write the column, always as CvDraft.
    const { parts, unchanged } = draft as CvDraft;
    const accepted = parts.map((part) => ({ ...part, accepted: accept.includes(part.id) }));
    const pictures = cvId ? await this.files.pictures(userId, cvId) : [];
    await this.finish(userId, id, applyChanges(source ?? "", accepted), { parts: accepted, unchanged }, pictures);
  }

  async approveLetter(userId: string, id: string, { text }: ApproveLetterDto): Promise<void> {
    const { draft } = await this.requireDraft(userId, id, "letter");
    const { warnings } = draft as LetterDraft;
    await this.finish(userId, id, letterToLatex(text), { text, warnings });
  }

  async getFile(userId: string, id: string) {
    const file = await this.database.run(userId, (tx) =>
      tx.document.findFirst({
        where: { id, userId },
        select: { kind: true, name: true, content: true, contentType: true },
      }),
    );
    if (!file?.content || !file.contentType) throw new NotFoundException("File not found");
    return { ...file, content: file.content, contentType: file.contentType };
  }

  /** The LaTeX of an approved CV, for people who want to edit it elsewhere. */
  async getLatex(userId: string, id: string): Promise<{ name: string; latex: string }> {
    const document = await this.database.run(userId, (tx) =>
      tx.document.findFirst({
        where: { id, userId, kind: "cv", approvedAt: { not: null } },
        select: { name: true, source: true, draft: true },
      }),
    );
    if (!document?.source) throw new NotFoundException("File not found");
    return { name: document.name, latex: applyChanges(document.source, (document.draft as CvDraft).parts) };
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.database.run(userId, (tx) => tx.document.deleteMany({ where: { id, userId } }));
    if (count === 0) throw new NotFoundException("Document not found");
  }

  private async start(
    userId: string,
    jobId: string,
    data: { kind: "cv" | "letter"; cvId: string; source?: string; request: CvRequest | LetterRequest },
  ): Promise<{ id: string }> {
    try {
      const document = await this.database.run(userId, async (tx) => {
        await giveUpOnLost(tx, userId);
        const { company } = await this.requireRoom(tx, userId, jobId);
        const name = `${data.kind === "cv" ? "CV" : "Cover letter"} - ${company}`.slice(0, 150);
        return tx.document.create({ data: { ...data, userId, jobId, name }, select: { id: true } });
      });
      await this.queue.send("write", { userId, documentId: document.id });
      return document;
    } catch (problem) {
      if (problem instanceof Prisma.PrismaClientKnownRequestError && problem.code === "P2002") {
        throw new ConflictException("AI is already writing this for the job");
      }
      throw problem;
    }
  }

  private async requireDraft(userId: string, id: string, kind: "cv" | "letter") {
    const document = await this.database.run(userId, (tx) =>
      tx.document.findFirst({ where: { id, userId, kind }, select: { status: true, cvId: true, source: true, draft: true } }),
    );
    if (!document) throw new NotFoundException("Document not found");
    if (document.status !== "ready") throw new ConflictException("This document is not ready yet");
    return document;
  }

  private async finish(
    userId: string,
    id: string,
    latex: string,
    draft: CvDraft | LetterDraft,
    pictures: Picture[] = [],
  ): Promise<void> {
    const { pdf, error } = await this.compiler.compile(userId, latex, pictures);
    if (!pdf) throw new UnprocessableEntityException(`The PDF could not be made: ${error}`);
    const { count } = await this.database.run(userId, (tx) =>
      tx.document.updateMany({
        where: { id, userId },
        data: { draft, content: pdf, contentType: "application/pdf", size: pdf.length, approvedAt: new Date() },
      }),
    );
    if (count === 0) throw new NotFoundException("Document not found");
  }

  private async requireRoom(tx: Prisma.TransactionClient, userId: string, jobId: string, size = 0) {
    const job = await this.requireJob(tx, userId, jobId);
    if ((await tx.document.count({ where: { userId, jobId } })) >= MAX_PER_JOB) {
      throw new BadRequestException(`A job can have up to ${MAX_PER_JOB} documents. Delete one first.`);
    }
    await requireStorage(tx, userId, size);
    return job;
  }

  private async requireJob(tx: Prisma.TransactionClient, userId: string, jobId: string) {
    // Locked, so that parallel requests cannot pass the limits together.
    await tx.$queryRaw`SELECT 1 FROM "jobs" WHERE "id" = ${jobId}::uuid FOR UPDATE`;
    const job = await tx.job.findFirst({ where: { id: jobId, userId }, select: { company: true } });
    if (!job) throw new NotFoundException("Job not found");
    return job;
  }
}

async function giveUpOnLost(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  const before = (age: number) => ({ lt: new Date(Date.now() - age) });
  await tx.document.updateMany({
    where: {
      userId,
      status: "pending",
      // While it waits, "error" says why.
      OR: [{ error: null, createdAt: before(GIVE_UP_MS) }, { createdAt: before(GIVE_UP_WAITING_MS) }],
    },
    data: { status: "failed", error: "This took too long. Please try again." },
  });
}
