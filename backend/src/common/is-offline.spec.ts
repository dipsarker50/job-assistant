import Anthropic from "@anthropic-ai/sdk";
import { expect, it } from "vitest";
import { isOffline } from "./is-offline.js";

const failure = (url: string, init?: RequestInit) => fetch(url, init).then(() => null, (error: unknown) => error);

it("recognises a missing connection, but not other problems", async () => {
  expect(isOffline(await failure("http://127.0.0.1:1"))).toBe(false); // "bad port", refused by fetch itself
  expect(isOffline(await failure("http://127.0.0.1:59999"))).toBe(true);
  expect(isOffline(await failure("http://does-not-exist.invalid"))).toBe(true);
  expect(isOffline(new DOMException("slow", "TimeoutError"))).toBe(false);
  expect(isOffline(new TypeError("unexpected redirect"))).toBe(false);
  expect(isOffline("text")).toBe(false);
});

it("recognises it through the Claude library", async () => {
  const claude = new Anthropic({ apiKey: "x", baseURL: "http://127.0.0.1:59999", maxRetries: 0, logLevel: "off" });
  expect(isOffline(await claude.models.list().then(() => null, (error: unknown) => error))).toBe(true);
});
