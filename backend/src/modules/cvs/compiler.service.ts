import {
  HttpException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ENV, type Env } from "../../config/env.js";

export type CompileResult =
  | { pdf: Uint8Array<ArrayBuffer>; error: null; errorLine: null }
  | { pdf: null; error: string; errorLine: number | null };

export type Picture = { name: string; content: Uint8Array };

const MAX_WAITING = 20;
const TIMEOUT_MS = 60_000;

/** Sends LaTeX and uploaded CVs to the isolated compiler, one at a time. */
@Injectable()
export class CompilerService {
  private readonly logger = new Logger(CompilerService.name);
  private readonly busyUsers = new Set<string>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(@Inject(ENV) private readonly env: Env) {}

  async compile(userId: string, source: string, pictures: Picture[] = []): Promise<CompileResult> {
    const body = JSON.stringify({
      source,
      pictures: pictures.map(({ name, content }) => ({ name, data: Buffer.from(content).toString("base64") })),
    });
    const response = await this.wait(userId, () => this.send("/compile", body));
    if (response.status === 200) return { pdf: response.body, error: null, errorLine: null };
    const problem = readJson(response.body) as { error: string; line: number | null };
    return { pdf: null, error: problem.error, errorLine: problem.line };
  }

  /** The text of a PDF or Word file. */
  async readText(userId: string, type: "pdf" | "docx", content: Uint8Array<ArrayBuffer>): Promise<string> {
    const response = await this.wait(userId, () => this.send(`/read?type=${type}`, content));
    const result = readJson(response.body) as { text: string; error: string };
    if (response.status !== 200) throw new UnprocessableEntityException(result.error);
    return result.text;
  }

  private async wait<T>(userId: string, send: () => Promise<T>): Promise<T> {
    // One per user, so nobody can fill the queue alone.
    if (this.busyUsers.has(userId)) {
      throw new HttpException("Your last CV is still being prepared. Try again in a moment.", 429);
    }
    if (this.busyUsers.size >= MAX_WAITING) {
      throw new ServiceUnavailableException("Too many CVs are waiting");
    }
    this.busyUsers.add(userId);
    const work = this.queue.then(send);
    this.queue = work.catch(() => undefined);
    try {
      return await work;
    } finally {
      this.busyUsers.delete(userId);
    }
  }

  /** Only returns 200 and 422. Everything else is our fault, not the user's. */
  private async send(path: string, body: string | Uint8Array<ArrayBuffer>) {
    let status: number;
    try {
      const response = await fetch(`${this.env.LATEX_URL}${path}`, {
        method: "POST",
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      status = response.status;
      if (status === 200 || status === 422) return { status, body: new Uint8Array(await response.arrayBuffer()) };
    } catch (error) {
      this.logger.error(`Compiler unavailable: ${error instanceof Error ? error.name : "unknown"}`);
      throw new ServiceUnavailableException();
    }
    this.logger.error(`Compiler returned ${status}`);
    throw new ServiceUnavailableException();
  }
}

const readJson = (body: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(body));
