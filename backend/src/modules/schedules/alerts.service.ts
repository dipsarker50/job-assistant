import { Inject, Injectable } from "@nestjs/common";
import { ENV, type Env } from "../../config/env.js";
import { QueueService } from "../../queue/queue.service.js";
import { UserDatabase } from "../../database/user-database.service.js";
import { MailService } from "../mail/mail.service.js";
import { AlertEmailService } from "../settings/alert-email.service.js";
import { SettingsService } from "../settings/settings.service.js";

const LISTED = 10;
const TRY_AGAIN_MS = 15 * 60_000;
/** Older news is not worth an email. Scoring can take a day when the AI's limit is reached. */
const GIVE_UP_MS = 48 * 60 * 60_000;

type AlertJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  score: number | null;
  deadline: Date | null;
  applyUrl: string | null;
  jobUrl: string | null;
};
type Result = {
  keyword: string;
  status: string;
  error: string | null;
  jobs: AlertJob[];
  /** The lowest score of a good match. */
  threshold: number;
};

/** Emails people about the results of their daily searches. */
@Injectable()
export class AlertsService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(AlertEmailService) private readonly alertEmail: AlertEmailService,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(MailService) private readonly mail: MailService,
  ) {}

  /**
   * Tells the user about finished daily searches, once each, after their jobs are scored.
   * An email that could not be sent is tried again later.
   */
  async sendFinished(userId: string): Promise<void> {
    const { qualifyThreshold: threshold } = await this.settings.get(userId);
    const results = await this.database.run(userId, async (tx) => {
      const finished = await tx.jobSearch.findMany({
        where: {
          userId,
          scheduleId: { not: null },
          status: { in: ["done", "failed"] },
          notifiedAt: null,
          finishedAt: { gt: new Date(Date.now() - GIVE_UP_MS) },
          jobs: { none: { scoring: "pending" } },
        },
        select: {
          id: true,
          keyword: true,
          status: true,
          error: true,
          schedule: { select: { email: true } },
          jobs: {
            select: {
              id: true,
              title: true,
              company: true,
              location: true,
              score: true,
              deadline: true,
              applyUrl: true,
              jobUrl: true,
            },
            orderBy: { score: { sort: "desc", nulls: "last" } },
          },
        },
      });
      const claimed: (Result & { id: string })[] = [];
      for (const { id, schedule, ...result } of finished) {
        const { count } = await tx.jobSearch.updateMany({
          where: { id, userId, notifiedAt: null },
          data: { notifiedAt: new Date() },
        });
        // Only low scores are not worth an email. A missing score is: a good job could hide behind it.
        const news = result.jobs.some(({ score }) => score === null || score >= threshold);
        if (count === 1 && schedule?.email && (news || result.status === "failed")) {
          claimed.push({ id, ...result, threshold });
        }
      }
      return claimed;
    });
    if (results.length === 0) return;
    const address = await this.alertEmail.addressOf(userId);
    if (!address) return;
    for (const result of results) {
      const { subject, text } = writeAlert(result, this.env.APP_ORIGIN);
      if (await this.mail.deliver(address, subject, text)) continue;
      await this.database.run(userId, (tx) =>
        tx.jobSearch.updateMany({ where: { id: result.id, userId }, data: { notifiedAt: null } }),
      );
      await this.queue.send("alert", { userId }, new Date(Date.now() + TRY_AGAIN_MS));
    }
  }
}

/** Job posts come from strangers, so their text stays on one line and out of the subject. */
export function writeAlert({ keyword, status, error, jobs, threshold }: Result, origin: string): { subject: string; text: string } {
  const footer = `\n\nChange or stop these emails: ${origin}/schedules`;
  if (status === "failed") {
    return {
      subject: "Your daily job search did not work",
      text: `The daily search for "${clean(keyword)}" stopped: ${error ?? "unknown problem"}${footer}`,
    };
  }
  const good = jobs.filter(({ score }) => score !== null && score >= threshold);
  const unscored = jobs.filter(({ score }) => score === null).length;
  const low = jobs.length - good.length - unscored;
  const more = good.length - LISTED;
  const parts = [
    good.length > 0
      ? `Good matches for "${clean(keyword)}", best first:`
      : `The daily search for "${clean(keyword)}" found new jobs, but no good match yet.`,
    ...good.slice(0, LISTED).map((job) => describeJob(job, origin)),
    more > 0 && `And ${more} more: ${origin}/jobs?view=qualified`,
    low > 0 && `${count(low, "other new job")} scored below ${threshold}.`,
    unscored > 0 && `AI could not score ${count(unscored, "new job")}. See why: ${origin}/jobs?view=new`,
  ];
  return {
    subject: good.length > 0 ? `${count(good.length, "new job")} for you` : `AI could not score ${count(unscored, "new job")}`,
    text: parts.filter(Boolean).join("\n\n") + footer,
  };
}

const count = (number: number, name: string) => `${number} ${name}${number === 1 ? "" : "s"}`;

/** The portal may run on one computer only, so the job's own page is listed too. */
function describeJob({ id, title, company, location, score, deadline, applyUrl, jobUrl }: AlertJob, origin: string) {
  const date = deadline?.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const page = jobUrl ?? applyUrl;
  return [
    `${score} - ${clean(title)}, ${clean(company)}`,
    `${clean(location)}${date ? `. Apply before ${date}` : ""}`,
    ...(page ? [`Job page: ${page}`] : []),
    `In Job Assistant: ${origin}/jobs/${id}`,
  ].join("\n");
}

const clean = (text: string) => text.replace(/[\s\p{Cc}]+/gu, " ").trim().slice(0, 150);
