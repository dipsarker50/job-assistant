import { Inject, Injectable, Logger, UnprocessableEntityException } from "@nestjs/common";
import type { ZodType } from "zod";
import { ENV, type Env } from "../../config/env.js";
import { CredentialsService } from "../credentials/credentials.service.js";
import type { AiProvider } from "../credentials/dto/save-credential.dto.js";
import { SettingsService } from "../settings/settings.service.js";

const PROVIDERS: Record<AiProvider, { name: string; url: string }> = {
  openrouter: { name: "OpenRouter", url: "https://openrouter.ai/api/v1" },
  openai: { name: "OpenAI", url: "https://api.openai.com/v1" },
  deepinfra: { name: "DeepInfra", url: "https://api.deepinfra.com/v1/openai" },
};
const ANSWER_TIMEOUT_MS = 120_000;
const LIST_TIMEOUT_MS = 15_000;

/** A problem that affects every request until the user fixes it, such as a wrong key. */
export class AiSetupError extends UnprocessableEntityException {}

/** Talks to the AI provider each user chose, with that user's own key. */
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(CredentialsService) private readonly credentials: CredentialsService,
    @Inject(SettingsService) private readonly settings: SettingsService,
  ) {}

  /** Also proves that the saved key works. */
  async listModels(userId: string, provider: AiProvider): Promise<string[]> {
    const reply = await this.call(userId, provider, "/models", undefined, LIST_TIMEOUT_MS);
    const { data } = reply as { data?: { id?: unknown }[] };
    return (data ?? [])
      .map((model) => model.id)
      .filter((id): id is string => typeof id === "string")
      .sort();
  }

  /** Asks a question and checks that the answer has the expected shape. Tries twice. */
  async askForJson<T>(
    userId: string,
    schema: ZodType<T>,
    instructions: string,
    content: string,
  ): Promise<T> {
    const { aiProvider, aiModel } = await this.settings.get(userId);
    if (!aiProvider || !aiModel) {
      throw new AiSetupError("Choose an AI provider and model in Settings first");
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const reply = await this.call(
        userId,
        aiProvider as AiProvider,
        "/chat/completions",
        {
          model: aiModel,
          messages: [
            { role: "system", content: instructions },
            { role: "user", content },
          ],
        },
        ANSWER_TIMEOUT_MS,
      );
      const { choices } = reply as { choices?: { message?: { content?: unknown } }[] };
      const result = schema.safeParse(parseJson(choices?.[0]?.message?.content));
      if (result.success) return result.data;
    }
    throw new UnprocessableEntityException(
      "The AI gave an answer that could not be used. Try again or choose another model.",
    );
  }

  private async call(
    userId: string,
    provider: AiProvider,
    path: string,
    body: object | undefined,
    timeout: number,
  ): Promise<unknown> {
    const { name, url } = PROVIDERS[provider];
    const key = await this.credentials.reveal(userId, provider);
    if (!key) throw new AiSetupError(`Add your ${name} key in Settings first`);
    try {
      const response = await fetch((this.env.AI_TEST_URL ?? url) + path, {
        method: body ? "POST" : "GET",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: body && JSON.stringify(body),
        // Never pass the key on to another address.
        redirect: "error",
        signal: AbortSignal.timeout(timeout),
      });
      if (response.ok) return await response.json();
      // The reply body is not logged: it can repeat parts of the CV.
      this.logger.warn(`${name} returned ${response.status}`);
      const Problem = response.status < 500 && response.status !== 400 ? AiSetupError : UnprocessableEntityException;
      throw new Problem(explain(name, response.status));
    } catch (error) {
      if (error instanceof UnprocessableEntityException) throw error;
      this.logger.warn(`${name} failed: ${error instanceof Error ? error.name : "unknown"}`);
      throw new UnprocessableEntityException(`${name} did not answer. Please try again.`);
    }
  }
}

function explain(name: string, status: number): string {
  if (status === 401 || status === 403) return `${name} did not accept your key`;
  if (status === 402) return `Your ${name} account has no credit left`;
  if (status === 404) return `${name} does not have the chosen model`;
  if (status === 429) return `${name} says you have reached a limit. Try again later.`;
  return `${name} had a problem. Please try again.`;
}

/** Models often wrap JSON in a code block or add a sentence around it. */
export function parseJson(answer: unknown): unknown {
  if (typeof answer !== "string") return undefined;
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  try {
    return JSON.parse(answer.slice(start, end + 1));
  } catch {
    return undefined;
  }
}
