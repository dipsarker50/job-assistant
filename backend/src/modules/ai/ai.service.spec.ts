import { expect, it } from "vitest";
import { geminiTextModels, isGeminiKeyProblem, parseJson } from "./ai.service.js";

it("reads JSON even when the model adds text around it", () => {
  expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  expect(parseJson('```json\n{"a":{"b":2}}\n```')).toEqual({ a: { b: 2 } });
  expect(parseJson('Here it is: {"a":1} Hope this helps')).toEqual({ a: 1 });
  for (const bad of ["", "no", "{broken", null, 5]) expect(parseJson(bad)).toBeUndefined();
});

it("recognises a wrong Gemini key, which Google reports as a general problem", () => {
  expect(isGeminiKeyProblem(400, '{"error":{"code":400,"message":"Please pass a valid API key"}}')).toBe(true);
  expect(isGeminiKeyProblem(400, '{"error":{"code":400,"message":"Unknown field"}}')).toBe(false);
  expect(isGeminiKeyProblem(500, "API key service is down")).toBe(false);
});

it("lists only the Gemini models that write text", () => {
  const ids = ["models/gemini-3.8-flash", "gemini-3.5-flash-lite", "models/gemini-embedding-001", "imagen-4.0", "gemini-3-flash-image", "gemini-3-flash-live", "gemini-3-flash-tts"];
  expect(geminiTextModels(ids)).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
});
