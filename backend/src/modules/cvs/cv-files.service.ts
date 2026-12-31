import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { readFileType } from "../../common/file-type.js";
import { UserDatabase } from "../../database/user-database.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Picture } from "./compiler.service.js";
import { withoutPhoto } from "./designs/build.js";

const MAX_STORED_BYTES = 50_000_000;
const MAX_PICTURES = 5;
const MAX_PICTURE_BYTES = 1_000_000;

/** The photo of a CV with one of our designs. */
export const PHOTO = "photo.jpg";

export type NewCvFile = {
  kind: "picture" | "original" | "text";
  name: string;
  contentType: string;
  content: Uint8Array<ArrayBuffer>;
};

/** Pictures of a CV, and the file it was made from. */
@Injectable()
export class CvFilesService {
  constructor(@Inject(UserDatabase) private readonly database: UserDatabase) {}

  pictures(userId: string, cvId: string): Promise<Picture[]> {
    return this.database.run(userId, (tx) =>
      tx.cvFile.findMany({ where: { userId, cvId, kind: "picture" }, select: { name: true, content: true } }),
    );
  }

  /** What we read from the uploaded file. Null for a CV written in LaTeX. */
  async text(userId: string, cvId: string): Promise<string | null> {
    const file = await this.find(userId, cvId, "text");
    return file && new TextDecoder().decode(file.content);
  }

  async original(userId: string, cvId: string) {
    const file = await this.find(userId, cvId, "original");
    if (!file) throw new NotFoundException("File not found");
    return file;
  }

  async savePicture(userId: string, cvId: string, name: string, content: unknown): Promise<void> {
    if (!Buffer.isBuffer(content) || content.length === 0) throw new BadRequestException("The picture is empty");
    if (content.length > MAX_PICTURE_BYTES) throw new BadRequestException("A picture can be 1 MB at most");
    const contentType = readFileType(name, content);
    if (!contentType?.startsWith("image/")) throw new BadRequestException("This is not a real PNG or JPG picture");
    await this.database.run(userId, async (tx) => {
      await this.lockCv(tx, userId, cvId);
      await tx.cvFile.deleteMany({ where: { userId, cvId, kind: "picture", name } });
      if ((await tx.cvFile.count({ where: { userId, cvId, kind: "picture" } })) >= MAX_PICTURES) {
        throw new BadRequestException(`A CV can have up to ${MAX_PICTURES} pictures`);
      }
      await this.add(tx, userId, cvId, { kind: "picture", name, contentType, content: new Uint8Array(content) });
    });
  }

  async removePicture(userId: string, cvId: string, name: string): Promise<void> {
    const { count } = await this.database.run(userId, (tx) =>
      tx.cvFile.deleteMany({ where: { userId, cvId, kind: "picture", name } }),
    );
    if (count === 0) throw new NotFoundException("Picture not found");
  }

  async add(tx: Prisma.TransactionClient, userId: string, cvId: string, file: NewCvFile): Promise<void> {
    await requireStorage(tx, userId, file.content.length);
    await tx.cvFile.create({ data: { ...file, userId, cvId, size: file.content.length }, select: { id: true } });
  }

  /** The photo may have been removed since this LaTeX was written. */
  withPhotoIfPresent(source: string, pictures: Picture[]): string {
    return pictures.some(({ name }) => name === PHOTO) ? source : withoutPhoto(source);
  }

  private find(userId: string, cvId: string, kind: NewCvFile["kind"]) {
    return this.database.run(userId, (tx) =>
      tx.cvFile.findFirst({
        where: { userId, cvId, kind },
        select: { name: true, content: true, contentType: true },
      }),
    );
  }

  private async lockCv(tx: Prisma.TransactionClient, userId: string, cvId: string): Promise<void> {
    // Locked, so that parallel requests cannot pass the limits together.
    await tx.$queryRaw`SELECT 1 FROM "cvs" WHERE "id" = ${cvId}::uuid FOR UPDATE`;
    const cv = await tx.cv.findFirst({ where: { id: cvId, userId }, select: { id: true } });
    if (!cv) throw new NotFoundException("CV not found");
  }
}

/** Refuses a file that does not fit in the space each user has for documents and CV files. */
export async function requireStorage(tx: Prisma.TransactionClient, userId: string, size: number): Promise<void> {
  const documents = await tx.document.aggregate({ where: { userId }, _sum: { size: true } });
  const files = await tx.cvFile.aggregate({ where: { userId }, _sum: { size: true } });
  if ((documents._sum.size ?? 0) + (files._sum.size ?? 0) + size > MAX_STORED_BYTES) {
    throw new BadRequestException("Your 50 MB of storage is full. Delete some documents first.");
  }
}
