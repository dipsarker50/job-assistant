import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  UnprocessableEntityException,
} from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { type Messages, QueueService } from "../../queue/queue.service.js";
import { CvsService } from "../cvs/cvs.service.js";
import { SettingsService } from "../settings/settings.service.js";
import type { CvRequest, LetterRequest } from "./draft.js";
import { WritingService } from "./writing.service.js";

/** Writes CV changes and letters in the background. The user reviews them afterwards. */
@Injectable()
export class WritingWorker implements OnApplicationBootstrap {
  private readonly logger = new Logger(WritingWorker.name);

  constructor(
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(CvsService) private readonly cvs: CvsService,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(WritingService) private readonly writing: WritingService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.work("write", 4, (message) => this.run(message));
  }

  private async run({ userId, documentId }: Messages["write"]): Promise<void> {
    const document = await this.database.run(userId, (tx) =>
      tx.document.findFirst({
        where: { id: documentId, userId, status: "pending" },
        select: {
          kind: true,
          cvId: true,
          source: true,
          request: true,
          job: { select: { title: true, company: true, location: true, description: true, skills: true } },
        },
      }),
    );
    if (!document) return;
    const save = (data: Prisma.DocumentUpdateManyMutationInput) =>
      this.database.run(userId, (tx) =>
        tx.document.updateMany({ where: { id: documentId, userId, status: "pending" }, data }),
      );

    try {
      if (!document.cvId) throw new UnprocessableEntityException("The CV was deleted");
      const { profile } = await this.cvs.getConfirmed(userId, document.cvId);
      const { job, request } = document;
      // Only DocumentsService writes the column, always in the shape of its kind.
      const draft =
        document.kind === "cv"
          ? await this.writing.tailorCv(userId, document.source ?? "", request as CvRequest, profile, job)
          : await this.writing.writeLetter(userId, (request as LetterRequest).name, await this.today(userId), profile, job);
      await save({ status: "ready", draft });
    } catch (problem) {
      const expected = problem instanceof UnprocessableEntityException;
      if (!expected) this.logger.error(`Writing failed: ${problem instanceof Error ? problem.name : "unknown"}`);
      await save({ status: "failed", error: expected ? problem.message : "Something went wrong. Please try again." });
    }
  }

  /** Today's date where the user lives. */
  private async today(userId: string): Promise<string> {
    const { timezone } = await this.settings.get(userId);
    return new Date().toLocaleDateString("en-GB", { dateStyle: "long", timeZone: timezone });
  }
}
