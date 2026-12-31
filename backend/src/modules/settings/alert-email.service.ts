import { createHash, randomBytes } from "node:crypto";
import { BadRequestException, HttpException, Inject, Injectable, UnprocessableEntityException } from "@nestjs/common";
import { ENV, type Env } from "../../config/env.js";
import { AuthDatabase } from "../../database/auth-database.service.js";
import { UserDatabase } from "../../database/user-database.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { MailService } from "../mail/mail.service.js";
import { SettingsService } from "./settings.service.js";

const HOUR = 60 * 60_000;
const MAX_EMAILS_AN_HOUR = 5;
const NOTHING_WAITING = { newAlertEmail: null, alertCodeHash: null, alertCodeExpires: null };

/** Where job alerts go. A new address counts only after its owner agrees, so nobody can send emails to a stranger. */
@Injectable()
export class AlertEmailService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(UserDatabase) private readonly database: UserDatabase,
    @Inject(AuthDatabase) private readonly auth: AuthDatabase,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(MailService) private readonly mail: MailService,
  ) {}

  /** The confirmed address, or else the login email. Null when the account is gone. */
  async addressOf(userId: string): Promise<string | null> {
    const user = await this.auth.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) return null;
    return (await this.settings.get(userId)).alertEmail ?? user.email;
  }

  async request(userId: string, email: string): Promise<void> {
    const { alertEmail } = await this.settings.get(userId);
    if (email === alertEmail) return this.change(userId, NOTHING_WAITING);

    const code = randomBytes(32).toString("base64url");
    const alertCodeHash = hash(code);
    await this.database.run(userId, async (tx) => {
      await countEmail(tx, userId);
      await tx.userSettings.updateMany({
        where: { userId },
        data: { newAlertEmail: email, alertCodeHash, alertCodeExpires: new Date(Date.now() + 24 * HOUR) },
      });
    });
    const sent = await this.mail.deliver(
      email,
      "Confirm this address for job alerts",
      `Someone who uses Job Assistant wants to get job alerts at this address. If that is you, open this link within 24 hours, on a device where you are logged in:\n\n${this.env.APP_ORIGIN}/settings?alertCode=${code}#alerts\n\nIf it is not you, ignore this email. You will not get any alerts.`,
    );
    if (sent) return;
    await this.database.run(userId, (tx) =>
      tx.userSettings.updateMany({ where: { userId, alertCodeHash }, data: NOTHING_WAITING }),
    );
    throw notSent();
  }

  async confirm(userId: string, code: string): Promise<void> {
    const waiting = { userId, alertCodeHash: hash(code), alertCodeExpires: { gt: new Date() } };
    const changed = await this.database.run(userId, async (tx) => {
      const found = await tx.userSettings.findFirst({ where: waiting, select: { newAlertEmail: true } });
      if (!found) return 0;
      const data = { ...NOTHING_WAITING, alertEmail: found.newAlertEmail };
      return (await tx.userSettings.updateMany({ where: waiting, data })).count;
    });
    if (changed === 0) throw new BadRequestException("That link has expired or was already used.");
  }

  remove(userId: string): Promise<void> {
    return this.change(userId, { ...NOTHING_WAITING, alertEmail: null });
  }

  async sendTest(userId: string): Promise<void> {
    const address = await this.addressOf(userId);
    if (!address) return;
    await this.database.run(userId, (tx) => countEmail(tx, userId));
    const text = `This is a test. Your job alerts will arrive at this address.\n\nChange the address: ${this.env.APP_ORIGIN}/settings#alerts`;
    if (!(await this.mail.deliver(address, "Test email from Job Assistant", text))) throw notSent();
  }

  private async change(userId: string, data: Prisma.UserSettingsUpdateManyMutationInput): Promise<void> {
    await this.database.run(userId, (tx) => tx.userSettings.updateMany({ where: { userId }, data }));
  }
}

const hash = (code: string) => createHash("sha256").update(code).digest("hex");
const notSent = () => new UnprocessableEntityException("The email could not be sent. Try again later.");

/** Refuses when the user sent too many. The locked settings row makes parallel requests wait for each other. */
async function countEmail(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  const action = "alert_email.sent";
  await tx.$queryRaw`SELECT 1 FROM "user_settings" WHERE "user_id" = ${userId} FOR UPDATE`;
  const recent = await tx.auditLog.count({ where: { userId, action, createdAt: { gt: new Date(Date.now() - HOUR) } } });
  if (recent >= MAX_EMAILS_AN_HOUR) {
    throw new HttpException(`You can send ${MAX_EMAILS_AN_HOUR} of these emails an hour. Try again later.`, 429);
  }
  await tx.auditLog.create({ data: { userId, action } });
}
