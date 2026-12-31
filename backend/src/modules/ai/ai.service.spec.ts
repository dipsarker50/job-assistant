import { UnprocessableEntityException } from "@nestjs/common";
import { expect, it } from "vitest";
import { AiKeyError, AiLimitError, AiOfflineError, AiSetupError, aiProblem, bothFailed, retryTime } from "./ai-problems.js";
import { freeFirst, geminiTextModels, parseJson, realStatus } from "./ai.service.js";

it("reads JSON even when the model adds text around it", () => {
  expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  expect(parseJson('```json\n{"a":{"b":2}}\n```')).toEqual({ a: { b: 2 } });
  expect(parseJson('Here it is: {"a":1} Hope this helps')).toEqual({ a: 1 });
  for (const bad of ["", "no", "{broken", null, 5]) expect(parseJson(bad)).toBeUndefined();
});

it("recognises a wrong Gemini key, which Google reports as a general problem", () => {
  expect(realStatus("gemini", 400, '{"error":{"code":400,"message":"Please pass a valid API key"}}')).toBe(401);
  expect(realStatus("gemini", 400, '{"error":{"code":400,"message":"Unknown field"}}')).toBe(400);
  expect(realStatus("gemini", 500, "API key service is down")).toBe(500);
  expect(realStatus("openai", 400, "API key")).toBe(400);
  expect(realStatus("tokenharbor", 403, '{"error":{"code":"free_tier_limit_reached"}}')).toBe(429);
});

it("lists only the Gemini models that write text", () => {
  const ids = ["models/gemini-3.8-flash", "gemini-3.5-flash-lite", "models/gemini-embedding-001", "imagen-4.0", "gemini-3-flash-image", "gemini-3-flash-live", "gemini-3-flash-tts"];
  expect(geminiTextModels(ids)).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
});

it("shows free models first", () => {
  expect(freeFirst(["b/paid", "z/model:free", "openrouter/free", "a/paid", "a/freedom"])).toEqual([
    "openrouter/free",
    "z/model:free",
    "a/freedom",
    "a/paid",
    "b/paid",
  ]);
});

it("reads when a limit ends, and ignores values it could misread", () => {
  const now = Date.UTC(2027, 0, 1);
  const read = (headers: Record<string, string>) => retryTime(new Headers(headers), now)?.getTime();
  expect(read({ "retry-after": "60" })).toBe(now + 60_000);
  expect(read({ "x-ratelimit-reset": String(now + 5_000) })).toBe(now + 5_000);
  for (const value of ["58s", "60", String(now / 1000)]) expect(read({ "x-ratelimit-reset": value })).toBeUndefined();
  expect(read({ "retry-after": "Fri, 01 Jan 2027 00:00:00 GMT" })).toBeUndefined();
  expect(read({})).toBeUndefined();
});

it("reports the most useful problem when both AIs fail", () => {
  const limit = (at?: number) => new AiLimitError("limit", at === undefined ? undefined : new Date(at));
  const key = aiProblem("Backup", 401);
  const down = aiProblem("Main", 500);
  expect(key).toBeInstanceOf(AiKeyError);
  expect(aiProblem("Main", 402)).toBeInstanceOf(AiSetupError);
  expect(down).not.toBeInstanceOf(AiSetupError);
  expect(bothFailed(limit(5), key)).toBe(key);
  expect(bothFailed(down, new Error("x"))).toBe(down);
  expect(bothFailed(down, aiProblem("Backup", 500))).toMatchObject({ message: "Main had a problem. Backup had a problem. Try again later." });
  expect(bothFailed(limit(9), limit(5))).toMatchObject({ retryAt: new Date(5), message: expect.stringMatching(/^Both/) });
  expect(bothFailed(limit(), limit(5))).toMatchObject({ retryAt: new Date(5) });
  expect(bothFailed(new AiOfflineError("Main"), new AiOfflineError("Backup"))).toMatchObject({ message: expect.stringMatching(/^Main could not be reached/) });
  const unusable = new UnprocessableEntityException("Backup gave an answer that could not be used. Try again or choose another model.");
  expect(bothFailed(aiProblem("Main", 429), unusable)).toMatchObject({
    retryAt: undefined,
    message: "Main says you have reached a limit. Backup gave an answer that could not be used. Try again later.",
  });
  expect(bothFailed(aiProblem("Main", 429), unusable)).toBeInstanceOf(AiLimitError);
});
