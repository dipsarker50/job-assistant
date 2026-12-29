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
import { CompilerService } from "./compiler.service.js";
import type { CreateCvDto, Profile, SaveBlocksDto, UpdateCvDto } from "./dto/cv.dto.js";
import { type Block, carryOver, findBlocks, lockedSections, makeCustomBlock } from "./latex/blocks.js";

const MAX_CVS = 10;
const KEPT_VERSIONS = 20;

const cvFields = {
  id: true,
  name: true,
  isDefault: true,
  tailorMode: true,
  profileConfirmedAt: true,
  updatedAt: true,
} as const;
const versionFields = { id: true, number: true, error: true, errorLine: true, createdAt: true } as const;

@Injectable()
export class CvsService {
  constructor(
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(CompilerService) private readonly compiler: CompilerService,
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
    const compiled = await this.compiler.compile(userId, source);
    return this.database.run(userId, async (tx) => {
      const count = await tx.cv.count({ where: { userId } });
      const cv = await tx.cv.create({
        data: { userId, name, isDefault: count === 0 },
        select: { id: true },
      });
      await tx.cvVersion.create({
        data: { userId, cvId: cv.id, number: 1, source, blocks: findBlocks(source), ...compiled },
        select: { id: true },
      });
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
    const previous = await this.latest(userId, cvId);
    if (previous.source === source) throw new BadRequestException("Nothing has changed");
    const compiled = await this.compiler.compile(userId, source);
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
      // The facts may have changed, so ask the user to confirm them again.
      await tx.cv.update({ where: { id: cvId, userId }, data: { profileConfirmedAt: null }, select: { id: true } });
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

  private async checkCvLimit(userId: string): Promise<void> {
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
