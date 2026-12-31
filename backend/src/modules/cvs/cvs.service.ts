import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CompilerService, type CompileResult } from "./compiler.service.js";
import { CvFilesService, type NewCvFile } from "./cv-files.service.js";
import type { Contact, CreateCvDto, Profile, SaveBlocksDto, UpdateCvDto } from "./dto/cv.dto.js";
import { type Block, carryOver, findBlocks, lockedSections, makeCustomBlock } from "./latex/blocks.js";

const MAX_CVS = 10;
const KEPT_VERSIONS = 20;

const cvFields = {
  id: true,
  name: true,
  isDefault: true,
  tailorMode: true,
  design: true,
  showPhoto: true,
  profileConfirmedAt: true,
  updatedAt: true,
} as const;
const versionFields = { id: true, number: true, error: true, errorLine: true, createdAt: true } as const;

@Injectable()
export class CvsService {
  constructor(
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(CompilerService) private readonly compiler: CompilerService,
    @Inject(CvFilesService) private readonly files: CvFilesService,
  ) {}

  list(userId: string) {
    return this.database.run(userId, (tx) =>
      tx.cv.findMany({
        where: { userId },
        select: {
          ...cvFields,
          versions: { select: versionFields, orderBy: { number: "desc" }, take: 1 },
        },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      }),
    );
  }

  async create(userId: string, { name, source }: CreateCvDto) {
    await this.checkCvLimit(userId);
    return this.insert(userId, { name }, source, await this.compiler.compile(userId, source));
  }

  /** Saves a new CV with its first version. */
  insert(
    userId: string,
    data: { name: string; design?: string; contact?: Contact; profile?: Profile },
    source: string,
    compiled: CompileResult,
    files: NewCvFile[] = [],
  ): Promise<{ id: string }> {
    return this.database.run(userId, async (tx) => {
      const count = await tx.cv.count({ where: { userId } });
      const cv = await tx.cv.create({
        data: { ...data, userId, isDefault: count === 0 },
        select: { id: true },
      });
      await tx.cvVersion.create({
        data: { userId, cvId: cv.id, number: 1, source, blocks: findBlocks(source), ...compiled },
        select: { id: true },
      });
      for (const file of files) await this.files.add(tx, userId, cv.id, file);
      return cv;
    });
  }

  async get(userId: string, id: string) {
    const cv = await this.database.run(userId, (tx) =>
      tx.cv.findFirst({
        where: { id, userId },
        select: {
          ...cvFields,
          profile: true,
          contact: true,
          files: {
            where: { kind: { in: ["picture", "original"] } },
            select: { kind: true, name: true, size: true },
            orderBy: { createdAt: "asc" },
          },
          versions: { select: versionFields, orderBy: { number: "desc" } },
        },
      }),
    );
    if (!cv) throw new NotFoundException("CV not found");
    const { source, blocks } = await this.latest(userId, id);
    return { ...cv, source, blocks: withText(source, blocks), lockedSections: lockedSections(source) };
  }

  async update(userId: string, id: string, changes: UpdateCvDto) {
    return this.database.run(userId, async (tx) => {
      await this.requireCv(tx, userId, id);
      if (changes.isDefault) {
        await tx.cv.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      }
      return tx.cv.update({ where: { id, userId }, data: changes, select: cvFields });
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.database.run(userId, async (tx) => {
      const cv = await this.requireCv(tx, userId, id);
      await tx.cv.delete({ where: { id, userId }, select: { id: true } });
      if (!cv.isDefault) return;
      const next = await tx.cv.findFirst({
        where: { userId },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (next) await tx.cv.update({ where: { id: next.id }, data: { isDefault: true }, select: { id: true } });
    });
  }

  /** Adds a version. The user's choices about what may change are kept where possible. */
  async saveVersion(userId: string, cvId: string, source: string) {
    await this.requireOwnLatex(userId, cvId);
    const previous = await this.latest(userId, cvId);
    if (previous.source === source) throw new BadRequestException("Nothing has changed");
    // The facts may have changed, so ask the user to confirm them again.
    return this.addVersion(userId, cvId, previous, source, { profileConfirmedAt: null });
  }

  /** Makes the PDF again after a picture was added, replaced or removed. */
  async rebuild(userId: string, cvId: string) {
    const previous = await this.latest(userId, cvId);
    if (!previous.error) return this.addVersion(userId, cvId, previous, previous.source, {});
    // Without a PDF there is nothing to keep, so repair this version.
    const compiled = await this.compiler.compile(userId, previous.source, await this.files.pictures(userId, cvId));
    return this.database.run(userId, (tx) =>
      tx.cvVersion.update({ where: { id: previous.id, userId }, data: compiled, select: versionFields }),
    );
  }

  /** Compiles and saves a new version, together with changes to the CV itself. */
  async addVersion(
    userId: string,
    cvId: string,
    previous: { number: number; source: string; blocks: Block[] },
    source: string,
    changes: Prisma.CvUncheckedUpdateInput,
  ) {
    const compiled = await this.compiler.compile(userId, source, await this.files.pictures(userId, cvId));
    const blocks = carryOver(previous.source, previous.blocks, source);
    return this.database.run(userId, async (tx) => {
      const newest = await tx.cvVersion.findFirst({
        where: { cvId, userId },
        orderBy: { number: "desc" },
        select: { number: true },
      });
      if (newest?.number !== previous.number) {
        throw new ConflictException("This CV was changed in another window. Reload the page.");
      }
      const number = previous.number + 1;
      const version = await tx.cvVersion.create({
        data: { userId, cvId, number, source, blocks, ...compiled },
        select: versionFields,
      });
      await tx.cvVersion.deleteMany({ where: { cvId, userId, number: { lte: number - KEPT_VERSIONS } } });
      await tx.cv.update({ where: { id: cvId, userId }, data: changes, select: { id: true } });
      return version;
    });
  }

  async getSource(userId: string, cvId: string, versionId: string) {
    const version = await this.database.run(userId, (tx) =>
      tx.cvVersion.findFirst({
        where: { id: versionId, cvId, userId },
        select: { ...versionFields, source: true },
      }),
    );
    if (!version) throw new NotFoundException("Version not found");
    return version;
  }

  async getPdf(userId: string, cvId: string, versionId: string): Promise<Uint8Array> {
    const version = await this.database.run(userId, (tx) =>
      tx.cvVersion.findFirst({ where: { id: versionId, cvId, userId }, select: { pdf: true } }),
    );
    if (!version?.pdf) throw new NotFoundException("PDF not found");
    return version.pdf;
  }

  /** Saves which parts of the newest version may be tailored. */
  async saveBlocks(userId: string, cvId: string, input: SaveBlocksDto) {
    const { id, source, blocks } = await this.latest(userId, cvId);
    const wanted = new Set(input.editable);
    const removed = new Set(input.remove);
    const next = blocks
      .filter((block) => block.origin !== "custom" || !removed.has(block.id))
      .map((block) => ({ ...block, editable: wanted.has(block.id) }));
    for (const range of input.add) {
      const block = makeCustomBlock(source, range, next);
      if (typeof block === "string") throw new BadRequestException(block);
      next.push(block);
    }
    next.sort((a, b) => a.start - b.start);
    await this.database.run(userId, (tx) =>
      tx.cvVersion.update({ where: { id, userId }, data: { blocks: next }, select: { id: true } }),
    );
    return withText(source, next);
  }

  async confirmProfile(userId: string, id: string, profile: Profile) {
    await this.requireOwnLatex(userId, id);
    return this.saveProfile(userId, id, profile, true);
  }

  async saveProfile(userId: string, id: string, profile: Profile, confirmed: boolean) {
    return this.database.run(userId, async (tx) => {
      await this.requireCv(tx, userId, id);
      return tx.cv.update({
        where: { id, userId },
        data: { profile, profileConfirmedAt: confirmed ? new Date() : null },
        select: { profile: true, profileConfirmedAt: true },
      });
    });
  }

  /** The chosen CV, or the default one, with facts the user has confirmed. */
  async getConfirmed(userId: string, id?: string) {
    const cv = await this.database.run(userId, (tx) =>
      tx.cv.findFirst({
        where: { userId, ...(id ? { id } : { isDefault: true }) },
        select: { id: true, name: true, tailorMode: true, profile: true, profileConfirmedAt: true },
      }),
    );
    if (!cv) throw new UnprocessableEntityException(id ? "CV not found" : "Add a CV first");
    if (!cv.profile || !cv.profileConfirmedAt) {
      throw new UnprocessableEntityException(`Confirm the facts in "${cv.name}" first`);
    }
    // Only saveProfile writes the column, always as Profile.
    return {
      id: cv.id,
      name: cv.name,
      tailorMode: cv.tailorMode as "manual" | "auto",
      profile: cv.profile as Profile,
    };
  }

  async latest(userId: string, cvId: string) {
    const version = await this.database.run(userId, (tx) =>
      tx.cvVersion.findFirst({
        where: { cvId, userId },
        orderBy: { number: "desc" },
        select: { id: true, number: true, source: true, blocks: true, error: true },
      }),
    );
    if (!version) throw new NotFoundException("CV not found");
    // Only this service writes the column, always as Block[].
    return { ...version, blocks: version.blocks as Block[] };
  }

  /** A CV with one of our designs is written from its facts, so its LaTeX is never edited. */
  private async requireOwnLatex(userId: string, cvId: string): Promise<void> {
    const cv = await this.database.run(userId, (tx) =>
      tx.cv.findFirst({ where: { id: cvId, userId }, select: { design: true } }),
    );
    if (!cv) throw new NotFoundException("CV not found");
    if (cv.design) throw new BadRequestException("Change the details of this CV instead");
  }

  async checkCvLimit(userId: string): Promise<void> {
    const count = await this.database.run(userId, (tx) => tx.cv.count({ where: { userId } }));
    if (count >= MAX_CVS) throw new BadRequestException(`You can keep up to ${MAX_CVS} CVs`);
  }

  private async requireCv(tx: Prisma.TransactionClient, userId: string, id: string) {
    const cv = await tx.cv.findFirst({ where: { id, userId }, select: { isDefault: true } });
    if (!cv) throw new NotFoundException("CV not found");
    return cv;
  }
}

const withText = (source: string, blocks: Block[]) =>
  blocks.map((block) => ({ ...block, text: source.slice(block.start, block.end) }));
