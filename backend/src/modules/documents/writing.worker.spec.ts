import { describe, expect, it } from "vitest";
import { JAKE } from "../cvs/latex/samples.js";
import { findBlocks } from "../cvs/latex/blocks.js";
import { AiKeyError, AiLimitError, AiOfflineError } from "../ai/ai-problems.js";
import { WritingService } from "./writing.service.js";
import { nextTry, WritingWorker } from "./writing.worker.js";

const limit = (at?: number) => new AiLimitError("limit", at === undefined ? undefined : new Date(at));

it("tries again when the limit ends, at least every hour, for a day", () => {
  const now = Date.UTC(2027, 0, 1);
  const wait = (problem: AiLimitError, age = 0, tries = 0) => {
    const next = nextTry(problem, new Date(now - age), tries, now);
    return next && [next.at.getTime() - now, next.blindTries];
  };
  expect(wait(limit(now + 60_000))).toEqual([60_000, 0]);
  expect(wait(limit(now + 86_400_000))).toEqual([3_600_000, 0]);
  expect(wait(limit(now - 5))).toEqual([5_000, 0]);
  expect(wait(limit(now + 60_000), 86_400_001)).toBeNull();
  expect(wait(limit())).toEqual([300_000, 1]);
  expect(wait(limit(), 0, 5)).toEqual([300_000, 6]);
  expect(wait(limit(), 0, 6)).toBeNull();
});

describe("the worker", () => {
  /** A worker with one letter to write. "count" is 0 when the letter was deleted meanwhile. */
  async function write(problem: Error | null, blindTries?: number, count = 1) {
    const saved: object[] = [];
    const sent: unknown[][] = [];
    let handle: (message: object) => Promise<void> = async () => {};
    const queue = {
      work: async (_: string, __: number, run: typeof handle) => void (handle = run),
      send: async (...message: unknown[]) => void sent.push(message),
    };
    const document = { kind: "letter", cvId: "cv", request: { name: "A" }, createdAt: new Date(), job: {} };
    const tx = { document: { findFirst: async () => document, updateMany: async ({ data }: { data: object }) => (saved.push(data), { count }) } };
    const writing = {
      writeLetter: async () => {
        if (problem) throw problem;
        return { text: "", warnings: [] };
      },
    };
    const worker = new WritingWorker(
      queue as never,
      { run: (_: string, work: (client: typeof tx) => unknown) => work(tx) } as never,
      { getConfirmed: async () => ({ profile: {} }) } as never,
      { get: async () => ({ timezone: "UTC" }) } as never,
      writing as never,
    );
    await worker.onApplicationBootstrap();
    await handle({ userId: "u", documentId: "d", blindTries });
    return { saved, sent };
  }

  it("keeps a document waiting at a limit, and clears the note afterwards", async () => {
    const { saved, sent } = await write(limit(), 2);
    expect(saved).toEqual([{ error: expect.stringMatching(/limit is reached.*continue by itself/) }]);
    expect(sent).toEqual([["write", { userId: "u", documentId: "d", blindTries: 3 }, expect.any(Date)]]);
    expect((await write(new AiOfflineError("X"))).saved).toEqual([{ error: expect.stringMatching(/could not be reached/) }]);
    expect((await write(null)).saved).toEqual([expect.objectContaining({ status: "ready", error: null })]);
  });

  it("stops when tries are used up, the key is wrong or the document is gone", async () => {
    for (const { saved, sent } of [await write(limit(), 6), await write(new AiKeyError("limit"))]) {
      expect(saved).toEqual([{ status: "failed", error: "limit" }]);
      expect(sent).toEqual([]);
    }
    expect((await write(limit(), 0, 0)).sent).toEqual([]);
  });
});

it("keeps the first answer when the correction reaches a limit", async () => {
  const blocks = findBlocks(JAKE);
  const profile = { skills: [], experience: [], education: [], projects: [], other: [] };
  const job = { title: "", company: "", location: "", description: "Docker", skills: ["Docker"] };
  const tailor = (firstWorks: boolean) => {
    let calls = 0;
    const ai = {
      askForJson: async (_: string, __: unknown, ___: string, content: string) => {
        if (calls++ > 0) throw limit();
        const { parts } = JSON.parse(content) as { parts: { id: string; items: { text: string }[] }[] };
        return { parts: parts.map(({ id, items }) => ({ id, items: firstWorks ? items.map(({ text }) => `${text} Docker`) : [] })) };
      },
    };
    return new WritingService(ai as never).tailorCv("u", JAKE, { mode: "manual", blocks }, profile, job);
  };
  const { parts } = await tailor(true);
  expect(parts.length).toBeGreaterThan(0);
  expect(parts.every((part) => !part.accepted && part.warnings.includes("Docker"))).toBe(true);
  await expect(tailor(false)).rejects.toBeInstanceOf(AiLimitError);
});
