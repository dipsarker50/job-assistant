import { UnprocessableEntityException } from "@nestjs/common";
import { expect, it, vi } from "vitest";
import { AiKeyError, AiLimitError, AiOfflineError } from "../ai/ai-problems.js";
import { ScoringService } from "./scoring.service.js";

const sleep = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("node:timers/promises", () => ({ setTimeout: sleep }));

const SCORE = { score: 70, summary: "", strengths: [], gaps: [], failedRequirement: "" };

/** A scoring service with one waiting job and an AI that gives these answers in turn. */
function scoring(...answers: (Error | typeof SCORE)[]) {
  const job = { id: "1", cvId: null, scoring: "pending", scoringError: null as string | null, description: "" };
  const tx = {
    job: {
      findMany: async () => (job.scoring === "pending" ? [job] : []),
      updateMany: async ({ data }: { data: object }) => Object.assign(job, data),
    },
  };
  const ai = {
    askForJson: async () => {
      const answer = answers.length > 1 ? answers.shift()! : answers[0]!;
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  const database = { run: (_: string, work: (client: typeof tx) => unknown) => work(tx) };
  const cvs = { getConfirmed: async () => ({ profile: {} }) };
  sleep.mockClear();
  return { job, run: () => new ScoringService(database as never, ai as never, cvs as never).scoreWaiting("user") };
}
const limit = (inMs?: number) => new AiLimitError("limit", inMs === undefined ? undefined : new Date(Date.now() + inMs));

it("keeps jobs waiting until a known time, but checks again within 15 minutes", async () => {
  for (const [wait, expected] of [[60_000, 60_000], [86_400_000, 900_000], [-5, 5_000]] as const) {
    const { job, run } = scoring(limit(wait));
    const continueAt = await run();
    expect(Math.abs(continueAt!.getTime() - Date.now() - expected)).toBeLessThan(1_000);
    expect(job).toMatchObject({ scoring: "pending", scoringError: expect.stringMatching(/continue by itself/) });
  }
  expect(sleep).not.toHaveBeenCalled();
});

it("waits three minutes for a limit without a known end, then explains it", async () => {
  const stuck = scoring(limit());
  expect(await stuck.run()).toBeUndefined();
  expect(sleep).toHaveBeenCalledTimes(3);
  expect(stuck.job).toMatchObject({ scoring: "failed", scoringError: "limit" });

  const brief = scoring(limit(), SCORE);
  await brief.run();
  expect(sleep).toHaveBeenCalledTimes(1);
  expect(brief.job).toMatchObject({ scoring: "done", scoringError: null });
});

it("waits when the AI cannot be reached", async () => {
  const { job, run } = scoring(new AiOfflineError("OpenAI"), SCORE);
  const notes: (string | null)[] = [];
  sleep.mockImplementationOnce(async () => void notes.push(job.scoringError));
  await run();
  expect(notes).toEqual([expect.stringMatching(/could not be reached.*tried again/)]);
  expect(job).toMatchObject({ scoring: "done", scoringError: null });
});

it("does not wait for problems the user must fix", async () => {
  for (const problem of [new AiKeyError("wrong key"), new UnprocessableEntityException("bad answer")]) {
    const { job, run } = scoring(problem);
    expect(await run()).toBeUndefined();
    expect(job).toMatchObject({ scoring: "failed", scoringError: problem.message });
  }
});
