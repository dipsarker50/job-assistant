import { beforeAll, describe, expect, it } from "vitest";
import { PLAIN } from "../src/modules/cvs/latex/samples.js";
import { backendLogs, crash, inContainer, send, signUp, sql, type Visitor } from "./helpers.js";

type Search = { id: string; status: string; error: string | null; found: number; added: number; leftOut: number };
type Job = {
  id: string;
  title: string;
  status: string;
  score: number | null;
  scoring: string;
  scoringError: string | null;
  evaluation: { failedRequirement: string } | null;
  applyUrl: string | null;
  jobUrl: string | null;
  appliedAt: string | null;
};
type List = { items: Job[]; total: number; waitingForScore: number; scoringNote: string | null; failedScores: number };

const PROFILE = { skills: ["Python"], experience: [], education: [], projects: [], other: [] };
const POST = "We need a developer who knows SQL well. Send your application before the end of January.";
let alice: Visitor;
let bob: Visitor;

/** Gives a new user everything that searching needs. */
async function prepare(email: string): Promise<Visitor> {
  const visitor = await signUp(email);
  await send(visitor, "PUT", "/credentials/apify", { secret: "apify-test-working-key" });
  await send(visitor, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
  await send(visitor, "PUT", "/settings", { aiProvider: "openai", aiModel: "test/model-a", qualifyThreshold: 60 });
  const { id } = await send<{ id: string }>(visitor, "POST", "/cvs", { name: "CV", source: PLAIN }, 201);
  await send(visitor, "PUT", `/cvs/${id}/profile`, PROFILE);
  return visitor;
}
const jobs = (visitor: Visitor, query = "") => send<List>(visitor, "GET", `/jobs?${query}`);
const search = (visitor: Visitor, body: object, status = 201) =>
  send<Search>(visitor, "POST", "/searches", { source: "linkedin", keyword: "developer", ...body }, status);

/** Waits for background work and returns the newest search. */
async function settle(visitor: Visitor, seconds = 30): Promise<Search> {
  for (let i = 0; i < seconds * 2; i++) {
    const [newest] = await send<Search[]>(visitor, "GET", "/searches");
    if (newest?.status !== "running" && (await jobs(visitor)).waitingForScore === 0) return newest!;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Background work did not finish");
}

beforeAll(async () => {
  alice = await prepare("alice.jobs@example.com");
  bob = await prepare("bob.jobs@example.com");
}, 60_000);

describe("searching", () => {
  it("explains what is missing before spending money", async () => {
    const carol = await signUp("carol.jobs@example.com");
    await expect(search(carol, {})).rejects.toThrow(/422.*Add your Apify key/);
    await send(carol, "PUT", "/credentials/apify", { secret: "apify-test-working-key" });
    await expect(search(carol, {})).rejects.toThrow(/422.*Add a CV first/);
    await search(alice, { source: "https://evil.example" }, 400);
    await search(alice, { maxJobs: 5000 }, 400);
  }, 30_000);

  it("finds, cleans and scores LinkedIn jobs, one search at a time", async () => {
    const replies = await Promise.all(
      [1, 2, 3].map(() => alice.request("POST", "/api/searches", { source: "linkedin", keyword: "developer" })),
    );
    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409, 409]);

    expect(await settle(alice)).toMatchObject({ status: "done", found: 4, added: 3 });
    const { items, failedScores } = await jobs(alice);
    expect(items.map((job) => [job.title, job.score])).toEqual([
      ["Python Developer", 82],
      ["Truck Driver", 20],
      ["Confusing Role", null],
    ]);
    expect(items[1]!.evaluation!.failedRequirement).toBe("Needs a driving licence");
    expect(failedScores).toBe(1);

    const driver = await send<Job>(alice, "GET", `/jobs/${items[1]!.id}`);
    expect(driver.jobUrl).toBe("https://www.linkedin.com/jobs/view/2");
    expect(driver.applyUrl).toBe(driver.jobUrl); // Not the "javascript:" link it came with.
  }, 60_000);

  it("adds nothing when the same jobs are found again", async () => {
    await search(alice, {});
    expect(await settle(alice)).toMatchObject({ status: "done", found: 4, added: 0 });
  }, 40_000);

  it("searches Bdjobs with its own filters", async () => {
    await search(alice, { source: "bdjobs", jobType: "fulltime", jobLevel: "Top" });
    expect(await settle(alice)).toMatchObject({ status: "done", added: 1 });
    expect((await jobs(alice, "source=bdjobs")).items[0]).toMatchObject({ title: "SQL Developer", score: 82 });
  }, 40_000);

  it("searches Indeed UK and checks type and visa in each advert", async () => {
    const erin = await prepare("erin.jobs@example.com");
    const inLeeds = { source: "indeed", location: "Leeds", distanceMiles: 25 };
    await search(erin, { ...inLeeds, distanceMiles: 7 }, 400);
    await search(erin, { ...inLeeds, jobType: "fulltime", visaSponsorship: true });
    expect(await settle(erin)).toMatchObject({ status: "done", found: 1, added: 1 });
    await search(erin, { ...inLeeds, maxJobs: 3 });
    expect(await settle(erin)).toMatchObject({ status: "done", found: 3, added: 3 });
    const { items } = await jobs(erin, "source=indeed&sort=newest");
    expect(Object.fromEntries((items as { title: string; visa?: string }[]).map(({ title, visa }) => [title, visa]))).toEqual({
      ...{ "Go Developer": "offered", "React Developer": "offered", "Node Developer": "refused", "Java Developer": "required" },
    });
  }, 60_000);

  it("continues after a crash without paying for a second run", async () => {
    await search(bob, { keyword: "slow developer" });
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    crash("worker");
    expect(await settle(bob, 100)).toMatchObject({ status: "done", added: 3 });
    const started = JSON.parse(inContainer("fake-services", "wget -qO- http://127.0.0.1:9000/started-runs"));
    expect(started.filter((keyword: string) => keyword === "slow developer")).toHaveLength(1);
  }, 120_000);

  it("checks an Apify key without starting a search", async () => {
    const dave = await signUp("dave.jobs@example.com");
    const check = async () => {
      const reply = await dave.request("GET", "/api/searches/check-key");
      return `${reply.status} ${await reply.text()}`;
    };
    expect(await check()).toMatch(/^422.*Add your Apify key/);
    const secret = "apify-rejected-check-456";
    await send(dave, "PUT", "/credentials/apify", { secret });
    const refused = await check();
    expect(refused).toMatch(/^422.*Apify did not accept your key/);
    expect(refused + backendLogs()).not.toContain(secret);
    await send(dave, "PUT", "/credentials/apify", { secret: "apify-test-working-key" });
    expect(await check()).toBe("204 ");
    expect(await send(dave, "GET", "/searches")).toEqual([]);
  }, 30_000);

  it("explains a rejected Apify key and never logs it", async () => {
    const secret = "apify-rejected-key-123";
    await send(alice, "PUT", "/credentials/apify", { secret });
    await search(alice, {});
    expect(await settle(alice)).toMatchObject({ status: "failed", error: "Apify did not accept your key" });
    expect(backendLogs()).not.toContain(secret);
  }, 40_000);
});

describe("organising jobs", () => {
  it("filters by status, score, seen and text", async () => {
    const { items } = await jobs(alice);
    const developer = items.find((job) => job.title === "Python Developer")!;
    expect((await jobs(alice, "view=qualified")).items.map((job) => job.title).sort()).toEqual([
      "Python Developer",
      "SQL Developer",
    ]);

    const fresh = (await jobs(alice, "view=new")).total;
    await send(alice, "GET", `/jobs/${developer.id}`);
    expect((await jobs(alice, "view=new")).total).toBe(fresh - 1);

    await send(alice, "PUT", `/jobs/${developer.id}`, { status: "applied" }, 204);
    expect((await jobs(alice, "view=applied")).items.map((job) => job.id)).toEqual([developer.id]);
    expect((await jobs(alice, "view=open")).items.some((job) => job.id === developer.id)).toBe(false);
    expect((await send<Job>(alice, "GET", `/jobs/${developer.id}`)).appliedAt).toBeTruthy();

    expect((await jobs(alice, "view=all&search=khulna")).items.map((job) => job.title)).toEqual(["SQL Developer"]);
    expect((await jobs(alice, `view=all&search=${encodeURIComponent("%' OR 1=1 --")}`)).total).toBe(0);
    await send(alice, "PUT", `/jobs/${developer.id}`, { status: "hired" }, 400);
  });

  it("adds a pasted job once", async () => {
    const first = await send<{ id: string; added: boolean }>(alice, "POST", "/jobs/paste", { text: POST }, 201);
    expect(first.added).toBe(true);
    await settle(alice);
    expect(await send<Job>(alice, "GET", `/jobs/${first.id}`)).toMatchObject({
      title: "Pasted Developer",
      score: 82,
      applyUrl: null,
      deadline: "2027-01-31T00:00:00.000Z",
    });
    const second = await send(alice, "POST", "/jobs/paste", { text: POST }, 201);
    expect(second).toEqual({ id: first.id, added: false });
  }, 40_000);

  it("explains a rejected AI key, then scores again once it is fixed", async () => {
    const [job] = (await jobs(alice, "view=qualified")).items;
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-rejected-key-1" });
    await send(alice, "POST", `/jobs/${job!.id}/score`, {}, 204);
    await settle(alice);
    const failed = await send<Job>(alice, "GET", `/jobs/${job!.id}`);
    expect(failed).toMatchObject({ scoring: "failed", scoringError: "OpenAI did not accept your key" });

    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
    await send(alice, "POST", "/jobs/retry-scores", undefined, 204);
    await settle(alice);
    expect(await send<Job>(alice, "GET", `/jobs/${job!.id}`)).toMatchObject({ scoring: "done", score: 82 });
  }, 40_000);
});

describe("reaching the AI's limit", () => {
  it("waits, says so, and continues by itself, even after a crash", async () => {
    // An earlier test leaves a job that could not be scored.
    const { items: [job], failedScores } = await jobs(alice, "view=qualified");
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-limited-key-1" });
    await send(alice, "POST", `/jobs/${job!.id}/score`, {}, 204);
    await expect.poll(async () => (await jobs(alice)).scoringNote, { timeout: 15_000, interval: 300 }).toMatch(/continue by itself/);
    expect(await jobs(alice)).toMatchObject({ waitingForScore: 1, failedScores });
    crash("worker");
    await settle(alice, 60);
    expect(await send<Job>(alice, "GET", `/jobs/${job!.id}`)).toMatchObject({ scoring: "done", score: 82, scoringError: null });
    expect((await jobs(alice)).scoringNote).toBeNull();
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
  }, 90_000);
});

describe("keeping jobs private", () => {
  it("hides one user's jobs from another on every route", async () => {
    const [mine] = (await jobs(alice, "view=all")).items;
    await send(bob, "GET", `/jobs/${mine!.id}`, undefined, 404);
    await send(bob, "PUT", `/jobs/${mine!.id}`, { status: "hidden" }, 404);
    await send(bob, "POST", `/jobs/${mine!.id}/score`, {}, 404);
    const [cv] = await send<{ id: string }[]>(alice, "GET", "/cvs");
    await search(bob, { cvId: cv!.id }, 422);
    await send(bob, "POST", "/jobs/paste", { text: POST, cvId: cv!.id }, 422);
    expect((await jobs(bob, "view=all")).items.some((job) => job.id === mine!.id)).toBe(false);
  });

  it("is also enforced by the database", async () => {
    const id = (email: string) => sql("portal_owner", `SELECT id FROM "user" WHERE email = '${email}'`);
    const [aliceId, bobId] = [id("alice.jobs@example.com"), id("bob.jobs@example.com")];
    const asBob = (query: string) => sql("portal_app", `BEGIN; SET LOCAL app.user_id = '${bobId}'; ${query}; COMMIT;`);
    for (const table of ["jobs", "job_searches"]) {
      expect(asBob(`SELECT count(*) FROM ${table} WHERE user_id = '${aliceId}'`)).toBe("0");
      expect(sql("portal_app", `SELECT count(*) FROM ${table}`)).toBe("0");
    }
    const [cv] = await send<{ id: string }[]>(alice, "GET", "/cvs");
    expect(() => asBob(`UPDATE jobs SET cv_id = '${cv!.id}'`)).toThrow(/row-level security/);
  });

  it("keeps only ids in the work queue, out of reach of the login role", () => {
    const messages = sql("portal_app", "SELECT DISTINCT jsonb_object_keys(data::jsonb) FROM queue.job WHERE name IN ('search', 'score')");
    expect(messages.split("\n").sort()).toEqual(["searchId", "userId"]);
    expect(() => sql("portal_auth", "SELECT count(*) FROM queue.job")).toThrow(/permission denied/);
  });
});
