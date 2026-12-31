import { Inject, Injectable, Logger } from "@nestjs/common";
import { createTransport, type Transporter } from "nodemailer";
import { ENV, type Env } from "../../config/env.js";

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(@Inject(ENV) env: Env) {
    this.from = env.MAIL_FROM;
    this.transport = createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      // Never send a password over an open connection.
      requireTLS: Boolean(env.SMTP_USER),
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    });
  }

  /**
   * Sends in the background. Waiting would make replies slower for addresses
   * that have an account, which reveals who is registered.
   */
  send(to: string, subject: string, text: string): void {
    void this.deliver(to, subject, text);
  }

  /** Waits until the email is sent. Returns false when that failed. */
  async deliver(to: string, subject: string, text: string): Promise<boolean> {
    try {
      await this.transport.sendMail({ from: this.from, to, subject, text });
      return true;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "unknown error";
      this.logger.error(`Could not send "${subject}": ${reason}`);
      return false;
    }
  }
}
