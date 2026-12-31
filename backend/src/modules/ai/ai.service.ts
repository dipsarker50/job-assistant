import { Inject, Injectable, Logger, UnprocessableEntityException } from "@nestjs/common";
import type { ZodType } from "zod";
import { ENV, type Env } from "../../config/env.js";
import { CredentialsService } from "../credentials/credentials.service.js";
import type { AiProvider } from "../credentials/dto/save-credential.dto.js";
import { SettingsService } from "../settings/settings.service.js";
import { AiSetupError, aiProblem } from "./ai-problems.js";
import { askClaude, type ClaudeAccess, listClaudeModels } from "./claude.js";

/** Providers that copy OpenAI's API. Claude has its own, in claude.ts. */
const PROVIDERS: Record<Exclude<AiProvider, "claude">, { name: string; url: string }> = {
  openrouter: { name: "OpenRouter", url: "https://openrouter.ai/api/v1" },
  openai: { name: "OpenAI", url: "https://api.openai.com/v1" },
  deepinfra: { name: "DeepInfra", url: "https://api.deepinfra.com/v1/openai" },
  gemini: { name: "Google Gemini", url: "https://generativelanguage.googleapis.com/v1beta/openai" },
};
const ANSWER_TIMEOUT_MS = 120_000;
const LIST_TIMEOUT_MS = 15_000;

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
    if (provider === "claude") {
      return (await this.withClaude(userId, LIST_TIMEOUT_MS, listClaudeModels)).sort();
    }
    const reply = await this.call(userId, provider, "/models", undefined, LIST_TIMEOUT_MS);
    const { data } = reply as { data?: { id?: unknown }[] };
    const ids = (data ?? []).map((model) => model.id).filter((id): id is string => typeof id === "string");
    return (provider === "gemini" ? geminiTextModels(ids) : ids).sort();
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
      const answer = await this.ask(userId, aiProvider as AiProvider, aiModel, instructions, content);
      const result = schema.safeParse(parseJson(answer));
      if (result.success) return result.data;
    }
    throw new UnprocessableEntityException(
      "The AI gave an answer that could not be used. Try again or choose another model.",
    );
  }

  private async ask(
    userId: string,
    provider: AiProvider,
    model: string,
    instructions: string,
    content: string,
  ): Promise<unknown> {
    if (provider === "claude") {
      return this.withClaude(userId, ANSWER_TIMEOUT_MS, (access) => askClaude(access, model, instructions, content));
    }
    const messages = [
      { role: "system", content: instructions },
      { role: "user", content },
    ];
    const reply = await this.call(userId, provider, "/chat/completions", { model, messages }, ANSWER_TIMEOUT_MS);
    const { choices } = reply as { choices?: { message?: { content?: unknown } }[] };
    return choices?.[0]?.message?.content;
  }

  private async withClaude<T>(
    userId: string,
    timeout: number,
    work: (access: ClaudeAccess) => Promise<T>,
  ): Promise<T> {
    const key = await this.requireKey(userId, "claude", "Claude");
    try {
      return await work({ key, testUrl: this.env.AI_TEST_URL, timeout });
    } catch (error) {
      throw this.expected("Claude", error);
    }
  }

  private async call(
    userId: string,
    provider: keyof typeof PROVIDERS,
    path: string,
    body: object | undefined,
    timeout: number,
  ): Promise<unknown> {
    const { name, url } = PROVIDERS[provider];
    const key = await this.requireKey(userId, provider, name);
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
      const wrongKey = provider === "gemini" && isGeminiKeyProblem(response.status, await response.text());
      throw aiProblem(name, wrongKey ? 401 : response.status);
    } catch (error) {
      throw this.expected(name, error);
    }
  }

  private async requireKey(userId: string, provider: AiProvider, name: string): Promise<string> {
    const key = await this.credentials.reveal(userId, provider);
    if (!key) throw new AiSetupError(`Add your ${name} key in Settings first`);
    return key;
  }

  /** Logs only our own message or the error's name: a provider's reply can repeat parts of the CV. */
  private expected(name: string, error: unknown): UnprocessableEntityException {
    if (error instanceof UnprocessableEntityException) {
      this.logger.warn(error.message);
      return error;
    }
    this.logger.warn(`${name} failed: ${error instanceof Error ? error.name : "unknown"}`);
    return new UnprocessableEntityException(`${name} did not answer. Please try again.`);
  }
}

/** Google answers a wrong key with 400, not the usual 401. */
export function isGeminiKeyProblem(status: number, reply: string): boolean {
  return status === 400 && /api key/i.test(reply);
}

/** Google also lists models that make pictures, sound or number lists. */
export function geminiTextModels(ids: string[]): string[] {
  const other = /(^|-)(embedding|image|imagen|veo|lyria|tts|audio|live|speech|aqa)(-|$)/;
  return ids.map((id) => id.replace(/^models\//, "")).filter((id) => !other.test(id));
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
