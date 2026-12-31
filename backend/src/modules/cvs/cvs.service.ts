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
import { CvFilesService, type NewCvFile, readPhoto } from "./cv-files.service.js";
import type { CreateCvDto, Profile, SaveBlocksDto, UpdateCvDto } from "./dto/cv.dto.js";
import { type Block, carryOver, findBlocks, lockedSections, makeCustomBlock } from "./latex/blocks.js";
import { findPhotos, photoName, setPhotoPath } from "./latex/photos.js";

const MAX_CVS = 10;
const KEPT_VERSIONS = 20;

const cvFields = {
  id: true,
  name: true,
  isDefault: true,
  tailorMode: true,
  kind: true,
  profileConfirmedAt: true,
  updatedAt: true,
  files: { where: { kind: "original" }, select: { name: true } },
} as const;
const versionFields = { id: true, number: true, error: true, errorLine: true, createdAt: true } as const;

@Injectable()
export class CvsService {
  constructor(
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(CompilerService) private readonly compiler: CompilerService,
    @Inject(CvFilesService) private readonly files: CvFilesService,
  ) {}

  async list(userId: string) {
    const cvs = await this.database.run(userId, (tx) =>
      tx.cv.findMany({
        where: { userId },
        select: {
          ...cvFields,
          versions: { select: versionFields, orderBy: { number: "desc" }, take: 1 },
        },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      }),
    );
    return cvs.map(withFileName);
  }

  async create(userId: string, { name, source }: CreateCvDto) {
    await this.checkCvLimit(userId);
    const compiled = await this.compiler.compile(userId, source);
    return this.insert(userId, { name }, async (tx, cvId) => {
      await tx.cvVersion.create({
        data: { userId, cvId, number: 1, source, blocks: findBlocks(source), ...compiled },
        select: { id: true },
      });
    });
  }

  /** Saves a CV that came as a PDF, Word file or text. It has no versions, because we never change it. */
  insertFile(userId: string, name: string, files: NewCvFile[]) {
    return this.insert(userId, { name, kind: "file" }, async (tx, cvId) => {
      for (const file of files) await this.files.add(tx, userId, cvId, file);
    });
  }

  private insert(
    userId: string,
    data: { name: string; kind?: "file" },
    fill: (tx: Prisma.TransactionClient, cvId: string) => Promise<void>,
  ): Promise<{ id: string }> {
    return this.database.run(userId, async (tx) => {
      const count = await tx.cv.count({ where: { userId } });
      const cv = await tx.cv.create({ data: { ...data, userId, isDefault: count === 0 }, select: { id: true } });
      await fill(tx, cv.id);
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
    const shared = withFileName(cv);
    if (cv.kind === "file") return { ...shared, source: "", blocks: [], lockedSections: [], photos: [] };
    const { source, blocks } = await this.latest(userId, id);
    return {
      ...shared,
      source,
      blocks: withText(source, blocks),
      lockedSections: lockedSections(source),
      photos: await this.photos(userId, id, source),
    };
  }

  async update(userId: string, id: string, changes: UpdateCvDto) {
    return this.database.run(userId, async (tx) => {
      await this.requireCv(tx, userId, id);
      if (changes.isDefault) {
        await tx.cv.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      }
      return withFileName(await tx.cv.update({ where: { id, userId }, data: changes, select: cvFields }));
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
    // The facts may have changed, so ask the user to confirm them again.
    return this.addVersion(userId, cvId, previous, source, { profileConfirmedAt: null });
  }

  /** Saves a photo, writes its path into the code and makes the PDF again. The facts stay confirmed. */
  async setPhoto(userId: string, cvId: string, number: number, content: unknown) {
    const { extension, ...file } = readPhoto(content);
    const previous = await this.latest(userId, cvId);
    const photos = findPhotos(previous.source);
    const photo = photos[number - 1];
    if (!photo) throw new BadRequestException("Your code has no place for this photo. Reload the page.");
    const name = photoName(photos, photo, extension);
    const source = setPhotoPath(previous.source, photo, name);
    const used = findPhotos(source).map(({ path }) => path);
    await this.files.savePicture(userId, cvId, { ...file, kind: "picture", name }, used);
    if (!previous.error) return this.addVersion(userId, cvId, previous, source, {});
    // Without a PDF there is nothing to keep, so repair this version.
    const compiled = await this.compiler.compile(userId, source, await this.files.pictures(userId, cvId));
    const blocks = carryOver(previous.source, previous.blocks, source);
    return this.database.run(userId, (tx) =>
      tx.cvVersion.update({
        where: { id: previous.id, userId },
        data: { source, blocks, ...compiled },
        select: versionFields,
      }),
    );
  }

  /** The photos the code asks for, and whether each one was uploaded. */
  private async photos(userId: string, cvId: string, source: string) {
    const photos = findPhotos(source);
    if (photos.length === 0) return [];
    const saved = new Set((await this.files.pictures(userId, cvId)).map(({ name }) => name));
    return photos.map(({ path }) => ({ path, saved: saved.has(path) }));
  }

  /** Compiles and saves a new version, together with changes to the CV itself. */
  private async addVersion(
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

  confirmProfile(userId: string, id: string, profile: Profile) {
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
    if (!version) {
      await this.database.run(userId, (tx) => this.requireCv(tx, userId, cvId));
      throw new UnprocessableEntityException("Only a LaTeX CV can be changed. Send your own file for this one.");
    }
    // Only this service writes the column, always as Block[].
    return { ...version, blocks: version.blocks as Block[] };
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

/** `file` is the name of the PDF or Word file the user uploaded. */
const withFileName = <T extends { files: { name: string }[] }>({ files, ...cv }: T) => ({
  ...cv,
  file: files[0]?.name ?? null,
});

const withText = (source: string, blocks: Block[]) =>
  blocks.map((block) => ({ ...block, text: source.slice(block.start, block.end) }));
