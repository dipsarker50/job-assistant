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
import { AiLimitError, AiOfflineError } from "../ai/ai-problems.js";
import { CvsService } from "../cvs/cvs.service.js";
import { SettingsService } from "../settings/settings.service.js";
import type { CvRequest, LetterRequest } from "./draft.js";
import { WritingService } from "./writing.service.js";

const LIMIT_NOTE = "Your AI limit is reached. Writing will continue by itself.";
const OFFLINE_NOTE = "Your AI could not be reached. Writing will be tried again by itself.";
const MINUTE = 60_000;
const SHORTEST_WAIT = 5_000;
/** Checking again this often notices a new key or model. */
const LONGEST_WAIT = 60 * MINUTE;
/** When the provider does not say when its limit ends. */
const BLIND_WAIT = 5 * MINUTE;
const BLIND_TRIES = 6;
const GIVE_UP = 24 * 60 * MINUTE;

/** When to try again after a limit, or null to give up. */
export function nextTry({ retryAt }: AiLimitError, createdAt: Date, blindTries: number, now = Date.now()) {
  if (now - createdAt.getTime() > GIVE_UP) return null;
  if (retryAt) {
    const wait = Math.min(Math.max(retryAt.getTime() - now, SHORTEST_WAIT), LONGEST_WAIT);
    return { at: new Date(now + wait), blindTries };
  }
  return blindTries < BLIND_TRIES ? { at: new Date(now + BLIND_WAIT), blindTries: blindTries + 1 } : null;
}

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

  private async run({ userId, documentId, blindTries = 0 }: Messages["write"]): Promise<void> {
    const document = await this.database.run(userId, (tx) =>
      tx.document.findFirst({
        where: { id: documentId, userId, status: "pending" },
        select: {
          kind: true,
          cvId: true,
          source: true,
          request: true,
          createdAt: true,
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
      await save({ status: "ready", draft, error: null });
    } catch (problem) {
      const next = problem instanceof AiLimitError ? nextTry(problem, document.createdAt, blindTries) : null;
      if (next) {
        const { count } = await save({ error: problem instanceof AiOfflineError ? OFFLINE_NOTE : LIMIT_NOTE });
        // Zero: the user deleted it meanwhile.
        if (count > 0) await this.queue.send("write", { userId, documentId, blindTries: next.blindTries }, next.at);
        return;
      }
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
