import { HttpException, Inject, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { ENV, type Env } from "../../config/env.js";

export type CompileResult =
  | { pdf: Uint8Array<ArrayBuffer>; error: null; errorLine: null }
  | { pdf: null; error: string; errorLine: number | null };

const MAX_WAITING = 20;
const TIMEOUT_MS = 60_000;

/** Sends LaTeX to the isolated compiler, one CV at a time. */
@Injectable()
export class CompilerService {
  private readonly logger = new Logger(CompilerService.name);
  private readonly busyUsers = new Set<string>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(@Inject(ENV) private readonly env: Env) {}

  async compile(userId: string, source: string): Promise<CompileResult> {
    // One per user, so nobody can fill the queue alone.
    if (this.busyUsers.has(userId)) {
      throw new HttpException("Your last CV is still being compiled. Try again in a moment.", 429);
    }
    if (this.busyUsers.size >= MAX_WAITING) {
      throw new ServiceUnavailableException("Too many CVs are waiting");
    }
    this.busyUsers.add(userId);
    const work = this.queue.then(() => this.send(source));
    this.queue = work.catch(() => undefined);
    try {
      return await work;
    } finally {
      this.busyUsers.delete(userId);
    }
  }

  private async send(source: string): Promise<CompileResult> {
    let response: Response;
    try {
      response = await fetch(`${this.env.LATEX_URL}/compile`, {
        method: "POST",
        body: source,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status === 200) {
        return { pdf: new Uint8Array(await response.arrayBuffer()), error: null, errorLine: null };
      }
      if (response.status === 422) {
        const problem = (await response.json()) as { error: string; line: number | null };
        return { pdf: null, error: problem.error, errorLine: problem.line };
      }
    } catch (error) {
      this.logger.error(`Compiler unavailable: ${error instanceof Error ? error.name : "unknown"}`);
      throw new ServiceUnavailableException();
    }
    this.logger.error(`Compiler returned ${response.status}`);
    throw new ServiceUnavailableException();
  }
}
