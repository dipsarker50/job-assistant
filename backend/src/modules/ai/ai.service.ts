import { Inject, Injectable, Logger, UnprocessableEntityException } from "@nestjs/common";
import type { ZodType } from "zod";
import { isOffline } from "../../common/is-offline.js";
import { ENV, type Env } from "../../config/env.js";
import { CredentialsService } from "../credentials/credentials.service.js";
import type { AiProvider } from "../credentials/dto/save-credential.dto.js";
import { SettingsService } from "../settings/settings.service.js";
import { AiKeyError, AiOfflineError, AiSetupError, aiProblem, bothFailed } from "./ai-problems.js";
import { askClaude, type ClaudeAccess, listClaudeModels } from "./claude.js";

/** Providers that copy OpenAI's API. Claude has its own, in claude.ts. */
const PROVIDERS: Record<Exclude<AiProvider, "claude">, { name: string; url: string }> = {
  openrouter: { name: "OpenRouter", url: "https://openrouter.ai/api/v1" },
  openai: { name: "OpenAI", url: "https://api.openai.com/v1" },
  deepinfra: { name: "DeepInfra", url: "https://api.deepinfra.com/v1/openai" },
  gemini: { name: "Google Gemini", url: "https://generativelanguage.googleapis.com/v1beta/openai" },
  tokenharbor: { name: "TokenHarbor", url: "https://tokenharbor.ai/v1" },
};
/** OpenRouter passes questions on. This leaves out companies that collect them. */
const PRIVATE_ONLY = { provider: { data_collection: "deny" } };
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
    // OpenRouter shows its models to everyone, so that alone proves nothing about the key.
    if (provider === "openrouter") await this.call(userId, provider, "/key", undefined, LIST_TIMEOUT_MS);
    const reply = await this.call(userId, provider, "/models", undefined, LIST_TIMEOUT_MS);
    const { data } = reply as { data?: { id?: unknown }[] };
    const ids = (data ?? []).map((model) => model.id).filter((id): id is string => typeof id === "string");
    return freeFirst(provider === "gemini" ? geminiTextModels(ids) : ids);
  }

  /** Asks the user's main AI, then their backup if they chose one, for an answer in the expected shape. */
  async askForJson<T>(
    userId: string,
    schema: ZodType<T>,
    instructions: string,
    content: string,
  ): Promise<T> {
    const { aiProvider, aiModel, backupProvider, backupModel } = await this.settings.get(userId);
    if (!aiProvider || !aiModel) {
      throw new AiSetupError("Choose an AI provider and model in Settings first");
    }
    try {
      return await this.askOne(userId, aiProvider as AiProvider, aiModel, schema, instructions, content);
    } catch (problem) {
      const expected = problem instanceof UnprocessableEntityException && !(problem instanceof AiKeyError);
      if (!expected || !backupProvider || !backupModel) throw problem;
      try {
        return await this.askOne(userId, backupProvider as AiProvider, backupModel, schema, instructions, content);
      } catch (backupProblem) {
        throw bothFailed(problem, backupProblem);
      }
    }
  }

  /** Tries twice, because a model sometimes breaks the requested shape. */
  private async askOne<T>(
    userId: string,
    provider: AiProvider,
    model: string,
    schema: ZodType<T>,
    instructions: string,
    content: string,
  ): Promise<T> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const answer = await this.ask(userId, provider, model, instructions, content);
      const result = schema.safeParse(parseJson(answer));
      if (result.success) return result.data;
    }
    throw new UnprocessableEntityException(
      `${provider === "claude" ? "Claude" : PROVIDERS[provider].name} gave an answer that could not be used. Try again or choose another model.`,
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
    const body = { model, messages, ...(provider === "openrouter" ? PRIVATE_ONLY : {}) };
    const reply = await this.call(userId, provider, "/chat/completions", body, ANSWER_TIMEOUT_MS);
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
      // Never shown or logged: it can repeat parts of the CV or contain adverts.
      const reply = await response.text();
      if (provider === "openrouter" && response.status === 404) {
        throw new AiSetupError(
          "OpenRouter has no private provider for this model, or the model is gone. Choose another model.",
        );
      }
      throw aiProblem(name, realStatus(provider, response.status, reply), response.headers);
    } catch (error) {
      throw this.expected(name, error);
    }
  }

  private async requireKey(userId: string, provider: AiProvider, name: string): Promise<string> {
    const key = await this.credentials.reveal(userId, provider);
    if (!key) throw new AiKeyError(`Add your ${name} key in Settings first`);
    return key;
  }

  /** Logs only our own message or the error's name: a provider's reply can repeat parts of the CV. */
  private expected(name: string, error: unknown): UnprocessableEntityException {
    if (error instanceof UnprocessableEntityException) {
      this.logger.warn(error.message);
      return error;
    }
    this.logger.warn(`${name} failed: ${error instanceof Error ? error.name : "unknown"}`);
    if (isOffline(error)) return new AiOfflineError(name);
    return new UnprocessableEntityException(`${name} did not answer. Please try again.`);
  }
}

/** Corrects the statuses that providers use in their own way. */
export function realStatus(provider: AiProvider, status: number, reply: string): number {
  // Google answers a wrong key with "bad request".
  if (provider === "gemini" && status === 400 && /api key/i.test(reply)) return 401;
  if (provider === "tokenharbor" && reply.includes("free_tier_limit_reached")) return 429;
  return status;
}

export function freeFirst(ids: string[]): string[] {
  const paid = (id: string) => Number(!/(:|\/)free$/.test(id));
  return [...ids].sort((a, b) => paid(a) - paid(b) || (a < b ? -1 : 1));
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
