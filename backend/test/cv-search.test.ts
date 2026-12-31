import { beforeAll, describe, expect, it } from "vitest";
import { PLAIN } from "../src/modules/cvs/latex/samples.js";
import { crash, emailsTo, inContainer, send, signUp, sql, type Visitor } from "./helpers.js";

type Search = { source: string; keyword: string; status: string; error: string | null; found: number; added: number; leftOut: number };
type Job = { id: string; title: string; source: string; score: number | null };
type Plan = { plan: object | null; outdated: boolean; countries: { code: string; websites: string[] }[] };

const PROFILE = { skills: ["Python", "SQL"], experience: [], education: [], projects: [], other: [] };
const FILTERS = { home: "BD", countries: ["GB", "AE"], remoteAbroad: true, without: ["sales"] };
const PLAN = { titles: ["Python Developer"], skills: ["Python"], filters: FILTERS };

async function prepare(email: string): Promise<{ visitor: Visitor; cvId: string }> {
  const visitor = await signUp(email);
  await send(visitor, "PUT", "/credentials/apify", { secret: "apify-test-working-key" });
  await send(visitor, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
  await send(visitor, "PUT", "/settings", { aiProvider: "openai", aiModel: "test/model-a" });
  const { id } = await send<{ id: string }>(visitor, "POST", "/cvs", { name: "CV", source: PLAIN }, 201);
  await send(visitor, "PUT", `/cvs/${id}/profile`, PROFILE);
  return { visitor, cvId: id };
}
const jobs = async (visitor: Visitor, query = "view=all") =>
  (await send<{ items: Job[]; total: number; waitingForScore: number }>(visitor, "GET", `/jobs?${query}`));
const search = (visitor: Visitor, cvId: string, plan: object = PLAN, status = 201) =>
  send<Search>(visitor, "POST", "/searches", { source: "cv", cvId, ...plan }, status);
const started = (word: string) =>
  (JSON.parse(inContainer("fake-services", "wget -qO- http://127.0.0.1:9000/started-runs")) as string[]).filter((run) => run.includes(word)).length;

async function settle(visitor: Visitor, seconds = 60): Promise<Search> {
  for (let i = 0; i < seconds * 2; i++) {
    const [newest] = await send<Search[]>(visitor, "GET", "/searches");
    if (newest?.status !== "running" && (await jobs(visitor)).waitingForScore === 0) return newest!;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Background work did not finish");
}

let alice: { visitor: Visitor; cvId: string };
let bob: { visitor: Visitor; cvId: string };
beforeAll(async () => {
  alice = await prepare("alice.cvsearch@example.com");
  bob = await prepare("bob.cvsearch@example.com");
}, 60_000);

describe("the search plan", () => {
  it("is suggested from the facts, then checked and saved by the user", async () => {
    const path = `/cvs/${alice.cvId}/search-plan`;
    const empty = await send<Plan>(alice.visitor, "GET", path);
    expect(empty).toMatchObject({ plan: null, outdated: false });
    expect(empty.countries.find(({ code }) => code === "BD")).toMatchObject({ websites: ["linkedin", "bdjobs"] });
    // The CV does not mention Kubernetes, so it is not suggested.
    expect(await send(alice.visitor, "POST", path)).toEqual({ titles: ["Python Developer", "Data Analyst"], skills: ["Python"] });

    await send(alice.visitor, "PUT", path, { ...PLAN, titles: [] }, 400);
    await send(alice.visitor, "PUT", path, PLAN, 204);
    expect(await send<Plan>(alice.visitor, "GET", path)).toMatchObject({ plan: PLAN, outdated: false });
    await send(alice.visitor, "PUT", `/cvs/${alice.cvId}/profile`, PROFILE);
    expect((await send<Plan>(alice.visitor, "GET", path)).outdated).toBe(true);
  });
});

describe("searching with a CV", () => {
  it("looks on every website, and adds and scores only the best 20", async () => {
    await search(alice.visitor, alice.cvId);
    const done = await settle(alice.visitor);
    expect(done).toMatchObject({ source: "cv", keyword: "Python Developer", status: "done", error: null, added: 20 });
    expect(done.leftOut).toBeGreaterThan(2);
    expect(done.found).toBe(done.added + done.leftOut);

    const { items, total } = await jobs(alice.visitor);
    expect(total).toBe(20);
    expect(items.every((job) => job.score === 82)).toBe(true);
    const titles = items.map((job) => job.title);
    expect(titles).not.toContain("Truck Driver");
    expect(titles).not.toContain("Python Sales Developer");
    expect(titles).not.toContain("Python Developer long ago");
    // Found on LinkedIn too. The longer advert is kept.
    expect(items.filter((job) => job.title === "Python Developer").map((job) => job.source)).toEqual(["glassdoor"]);
  }, 90_000);

  it("does not add the same jobs again", async () => {
    const before = (await jobs(alice.visitor)).items.map((job) => job.id);
    await search(alice.visitor, alice.cvId);
    await settle(alice.visitor);
    const { total } = await jobs(alice.visitor);
    expect(total).toBeLessThan(before.length + 10);
    const names = sql("portal_owner", "SELECT count(*) - count(DISTINCT (user_id, title, company)) FROM jobs WHERE cv_id = '" + alice.cvId + "'");
    expect(names).toBe("0");
  }, 90_000);

  it("finds remote jobs without an Apify key, and hides expired ones", async () => {
    const { visitor, cvId } = await prepare("carol.cvsearch@example.com");
    await send(visitor, "DELETE", "/credentials/apify", undefined, 204);
    await expect(search(visitor, cvId)).rejects.toThrow(/422.*Add your Apify key/);
    await search(visitor, cvId, { ...PLAN, filters: { ...FILTERS, countries: [] } });
    expect(await settle(visitor)).toMatchObject({ status: "done", found: 2, added: 1, leftOut: 1 });
    const [job] = (await jobs(visitor)).items;
    expect(job).toMatchObject({ title: "Python Developer for BD", source: "himalayas" });
    const { applyUrl, jobUrl } = await send<{ applyUrl: string; jobUrl: string }>(visitor, "GET", `/jobs/${job!.id}`);
    expect(jobUrl).toMatch(/^https:\/\/himalayas\.app\//);
    expect(applyUrl).toBe(`${jobUrl}?utm_source=api`);
    sql("portal_owner", `UPDATE jobs SET deadline = now() - interval '1 day' WHERE id = '${job!.id}'`);
    expect((await jobs(visitor)).total).toBe(0);
  }, 60_000);

  it("uses what it found when one website fails, and says which one", async () => {
    await send(bob.visitor, "PUT", "/credentials/apify", { secret: "apify-test-noglassdoor-key" });
    await search(bob.visitor, bob.cvId, { ...PLAN, filters: { ...FILTERS, countries: ["GB"], remoteAbroad: false } });
    const done = await settle(bob.visitor);
    expect(done).toMatchObject({ status: "done", error: expect.stringMatching(/^Some searches did not work\. Glassdoor: Your Apify account/) });
    expect(done.added).toBeGreaterThan(0);

    await send(bob.visitor, "PUT", "/credentials/apify", { secret: "apify-rejected-key-123" });
    await search(bob.visitor, bob.cvId, { ...PLAN, filters: { ...FILTERS, remoteAbroad: false } });
    expect(await settle(bob.visitor)).toMatchObject({ status: "failed", error: "Apify did not accept your key" });
    await send(bob.visitor, "PUT", "/credentials/apify", { secret: "apify-test-working-key" });
  }, 90_000);

  it("continues after a crash and pays for each website once", async () => {
    await search(bob.visitor, bob.cvId, { ...PLAN, titles: ["slow cv developer"], filters: { ...FILTERS, countries: ["GB"], remoteAbroad: false } });
    await new Promise((resolve) => setTimeout(resolve, 6_000));
    crash("worker");
    expect(await settle(bob.visitor, 140)).toMatchObject({ status: "done", error: null });
    expect(started("slow cv developer")).toBe(3);
  }, 170_000);
});

describe("daily searches with a CV", () => {
  it("run, and send one email", async () => {
    const { visitor, cvId } = await prepare("dave.cvsearch@example.com");
    const filters = { ...FILTERS, countries: ["BD"] };
    const daily = { source: "cv", cvId, ...PLAN, filters, time: "09:00" };
    await send(visitor, "POST", "/schedules", { ...daily, titles: [] }, 400);
    const { id } = await send<{ id: string }>(visitor, "POST", "/schedules", daily, 201);
    const [saved] = await send<{ source: string; filters: object }[]>(visitor, "GET", "/schedules");
    expect(saved).toMatchObject({ source: "cv", keyword: "Python Developer", filters: { ...PLAN, filters } });
    sql("portal_owner", `UPDATE search_schedules SET next_run_at = now() - interval '1 day' WHERE id = '${id}'`);
    await expect
      .poll(async () => (await emailsTo("dave.cvsearch@example.com", "new jobs for you")).length, { timeout: 80_000, interval: 1_000 })
      .toBe(1);
    await send(visitor, "PUT", `/schedules/${id}`, { source: "linkedin", keyword: "nurse", time: "10:00" }, 204);
    expect(await send(visitor, "GET", "/schedules")).toMatchObject([{ source: "linkedin", keyword: "nurse" }]);
  }, 100_000);
});

it("keeps one user's CV and plan from another", async () => {
  const path = `/cvs/${alice.cvId}/search-plan`;
  await send(bob.visitor, "GET", path, undefined, 404);
  await send(bob.visitor, "PUT", path, PLAN, 404);
  await send(bob.visitor, "POST", path, undefined, 422);
  await search(bob.visitor, alice.cvId, PLAN, 422);
  expect(await send<Plan>(alice.visitor, "GET", path)).toMatchObject({ plan: PLAN });
});
