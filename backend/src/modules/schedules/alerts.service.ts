import { Inject, Injectable } from "@nestjs/common";
import { ENV, type Env } from "../../config/env.js";
import { AuthDatabase } from "../../database/auth-database.service.js";
import { UserDatabase } from "../../database/user-database.service.js";
import { MailService } from "../mail/mail.service.js";

const LISTED = 10;

type Result = {
  keyword: string;
  status: string;
  error: string | null;
  jobs: { id: string; title: string; company: string; score: number | null }[];
};

/** Emails people about the results of their daily searches. */
@Injectable()
export class AlertsService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(AuthDatabase) private readonly auth: AuthDatabase,
    @Inject(MailService) private readonly mail: MailService,
  ) {}

  /** Tells the user about finished daily searches, once each, after their jobs are scored. */
  async sendFinished(userId: string): Promise<void> {
    const results = await this.database.run(userId, async (tx) => {
      const finished = await tx.jobSearch.findMany({
        where: {
          userId,
          scheduleId: { not: null },
          status: { in: ["done", "failed"] },
          notifiedAt: null,
          jobs: { none: { scoring: "pending" } },
        },
        select: {
          id: true,
          keyword: true,
          status: true,
          error: true,
          schedule: { select: { email: true } },
          jobs: {
            select: { id: true, title: true, company: true, score: true },
            orderBy: { score: { sort: "desc", nulls: "last" } },
          },
        },
      });
      const claimed: Result[] = [];
      for (const { id, schedule, ...result } of finished) {
        const { count } = await tx.jobSearch.updateMany({
          where: { id, userId, notifiedAt: null },
          data: { notifiedAt: new Date() },
        });
        // Nothing new is not worth an email.
        if (count === 1 && schedule?.email && (result.jobs.length > 0 || result.status === "failed")) {
          claimed.push(result);
        }
      }
      return claimed;
    });
    if (results.length === 0) return;
    const user = await this.auth.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) return;
    for (const result of results) {
      const { subject, text } = writeAlert(result, this.env.APP_ORIGIN);
      await this.mail.deliver(user.email, subject, text);
    }
  }
}

/** Job posts come from strangers, so their text stays on one line and out of the subject. */
export function writeAlert({ keyword, status, error, jobs }: Result, origin: string): { subject: string; text: string } {
  const footer = `\n\nChange or stop these emails: ${origin}/schedules`;
  if (status === "failed") {
    return {
      subject: "Your daily job search did not work",
      text: `The daily search for "${clean(keyword)}" stopped: ${error ?? "unknown problem"}${footer}`,
    };
  }
  const lines = jobs.slice(0, LISTED).map(
    (job) => `${job.score ?? "No score"} - ${clean(job.title)}, ${clean(job.company)}\n${origin}/jobs/${job.id}`,
  );
  const more = jobs.length > LISTED ? `\n\nAnd ${jobs.length - LISTED} more: ${origin}/jobs?view=new` : "";
  return {
    subject: jobs.length === 1 ? "1 new job for you" : `${jobs.length} new jobs for you`,
    text: `New results for "${clean(keyword)}", best match first:\n\n${lines.join("\n\n")}${more}${footer}`,
  };
}

const clean = (text: string) => text.replace(/[\s\p{Cc}]+/gu, " ").trim().slice(0, 150);
