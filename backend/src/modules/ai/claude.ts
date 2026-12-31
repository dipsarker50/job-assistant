import Anthropic from "@anthropic-ai/sdk";
import { UnprocessableEntityException } from "@nestjs/common";
import { aiProblem } from "./ai-problems.js";

const NAME = "Claude";
const URL = "https://api.anthropic.com";
const MAX_ANSWER_TOKENS = 16_000;

export type ClaudeAccess = { key: string; testUrl: string | undefined; timeout: number };

export async function listClaudeModels(access: ClaudeAccess): Promise<string[]> {
  return explainErrors(async () => {
    const ids: string[] = [];
    for await (const model of connect(access).models.list()) ids.push(model.id);
    return ids;
  });
}

export async function askClaude(
  access: ClaudeAccess,
  model: string,
  instructions: string,
  content: string,
): Promise<string> {
  return explainErrors(async () => {
    const answer = await connect(access).messages.create({
      model,
      max_tokens: MAX_ANSWER_TOKENS,
      system: instructions,
      messages: [{ role: "user", content }],
    });
    if (answer.stop_reason === "refusal") {
      throw new UnprocessableEntityException("Claude declined to answer this. Try another model.");
    }
    if (answer.stop_reason === "max_tokens") {
      throw new UnprocessableEntityException("Claude's answer was too long. Try again or choose another model.");
    }
    return answer.content.map((block) => (block.type === "text" ? block.text : "")).join("");
  });
}

/** Uses only the given key and address, never ones from the server's environment. */
function connect({ key, testUrl, timeout }: ClaudeAccess): Anthropic {
  return new Anthropic({
    apiKey: key,
    authToken: null,
    baseURL: testUrl ?? URL,
    timeout,
    maxRetries: 0,
    // Never pass the key on to another address.
    fetchOptions: { redirect: "error" },
    // Logs and traces could repeat parts of the CV.
    logLevel: "off",
    openTelemetry: false,
  });
}

async function explainErrors<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof Anthropic.APIError) || !error.status) throw error;
    // An empty balance can also arrive as a general "bad request".
    const noCredit = error.status === 400 && /credit balance/i.test(error.message);
    throw aiProblem(NAME, noCredit ? 402 : error.status, error.headers);
  }
}
