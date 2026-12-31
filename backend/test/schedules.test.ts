import { execFileSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { PLAIN } from "../src/modules/cvs/latex/samples.js";
import { crash, emailsTo, inContainer, linkFromEmail, plugIn, send, signUp, sql, unplug, type Visitor } from "./helpers.js";

type Schedule = {
  id: string;
  enabled: boolean;
  nextRunAt: string;
  error: string | null;
  searches: { status: string; error: string | null; added: number }[];
};

const PROFILE = { skills: ["Python"], experience: [], education: [], projects: [], other: [] };
const DAILY = { source: "linkedin", keyword: "daily developer", time: "09:00" };
let alice: Visitor;
let bob: Visitor;

async function prepare(email: string): Promise<Visitor> {
  const visitor = await signUp(email);
  await send(visitor, "PUT", "/credentials/apify", { secret: "apify-test-working-key" });
  await send(visitor, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
  await send(visitor, "PUT", "/settings", { aiProvider: "openai", aiModel: "test/model-a", timezone: "Asia/Dhaka" });
  const { id } = await send<{ id: string }>(visitor, "POST", "/cvs", { name: "CV", source: PLAIN }, 201);
  await send(visitor, "PUT", `/cvs/${id}/profile`, PROFILE);
  return visitor;
}
const list = (visitor: Visitor) => send<Schedule[]>(visitor, "GET", "/schedules");
const add = async (visitor: Visitor, body: object = {}) =>
  (await send<{ id: string }>(visitor, "POST", "/schedules", { ...DAILY, ...body }, 201)).id;
const find = async (visitor: Visitor, id: string) => (await list(visitor)).find((schedule) => schedule.id === id)!;
/** As if the computer had been off for some days. */
const makeDue = (id: string) =>
  sql("portal_owner", `UPDATE search_schedules SET next_run_at = now() - interval '3 days' WHERE id = '${id}'`);
const runsOf = (id: string) => Number(sql("portal_owner", `SELECT count(*) FROM job_searches WHERE schedule_id = '${id}'`));

async function until<T>(read: () => Promise<T>, isDone: (value: T) => boolean, seconds = 60): Promise<T> {
  for (let i = 0; i < seconds * 2; i++) {
    const value = await read();
    if (isDone(value)) return value;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Nothing happened in time");
}
const startedRuns = (keyword: string) => {
  const runs: string[] = JSON.parse(inContainer("fake-services", "wget -qO- http://127.0.0.1:9000/started-runs"));
  return runs.filter((run) => run === keyword).length;
};
const isFinished = (schedule: Schedule) => ["done", "failed"].includes(schedule.searches[0]?.status ?? "");

beforeAll(async () => {
  alice = await prepare("alice.daily@example.com");
  bob = await prepare("bob.daily@example.com");
}, 60_000);

describe("daily searches", () => {
  it("runs at the chosen clock time, also after the timezone changes", async () => {
    const id = await add(bob);
    const utcTime = async () => (await find(bob, id)).nextRunAt.slice(11, 16);
    expect(await utcTime()).toBe("03:00");
    await send(bob, "PUT", "/settings", { timezone: "Asia/Kolkata" });
    expect(await utcTime()).toBe("03:30");
    await send(bob, "PUT", `/schedules/${id}`, { ...DAILY, time: "10:15" }, 204);
    expect(await utcTime()).toBe("04:45");
    await send(bob, "DELETE", `/schedules/${id}`, undefined, 204);
  });

  it("catches up once after days off, scores the jobs and sends one email", async () => {
    const id = await add(alice);
    makeDue(id);
    const schedule = await until(() => find(alice, id), isFinished);
    expect(schedule.searches[0]).toMatchObject({ status: "done", added: 3 });
    expect(new Date(schedule.nextRunAt).getTime()).toBeGreaterThan(Date.now());
    const [email] = await until(() => emailsTo("alice.daily@example.com", "new job for you"), (found) => found.length > 0);
    expect(email).toContain("82 - Python Developer, Acme");
    expect(email).not.toContain("Truck Driver");
    expect(email).toContain("1 other new job scored below 50.");
    expect(email).toContain("AI could not score 1 new job.");
    expect(email).toMatch(/http:\/\/localhost:3100\/jobs\/[\w-]{36}/);

    // The same jobs again: nothing new, so no second email. No other missed day is run.
    await send(alice, "POST", `/schedules/${id}/run`, undefined, 201);
    await until(() => find(alice, id), isFinished);
    await new Promise((resolve) => setTimeout(resolve, 17_000));
    expect(runsOf(id)).toBe(2);
    expect(await emailsTo("alice.daily@example.com", "new job for you")).toHaveLength(1);
    expect((await send<{ new: number }>(alice, "GET", "/jobs/count")).new).toBe(3);
  }, 120_000);

  it("sends no email when no new job is a good match", async () => {
    const erin = await prepare("erin.daily@example.com");
    await send(erin, "PUT", "/settings", { qualifyThreshold: 90 });
    const id = await add(erin, { source: "bdjobs" });
    makeDue(id);
    await until(() => find(erin, id), isFinished);
    const done = () => sql("portal_owner", `SELECT count(*) FROM job_searches WHERE schedule_id = '${id}' AND notified_at IS NOT NULL`);
    await until(async () => done(), (count) => count === "1");
    expect((await send<{ new: number }>(erin, "GET", "/jobs/count")).new).toBe(1);
    expect(await emailsTo("erin.daily@example.com", "job")).toEqual([]);
  }, 90_000);

  it("runs two that are due together one after the other", async () => {
    const ids = [await add(bob, { email: false }), await add(bob, { source: "bdjobs", email: false })];
    ids.forEach(makeDue);
    await until(() => list(bob), (all) => all.every(isFinished), 80);
    expect(ids.map(runsOf)).toEqual([1, 1]);
    expect(await emailsTo("bob.daily@example.com", "new job")).toEqual([]);
    for (const id of ids) await send(bob, "DELETE", `/schedules/${id}`, undefined, 204);
  }, 120_000);

  it("starts once when the worker crashes right after", async () => {
    const id = await add(bob, { keyword: "slow crashing daily", email: false });
    makeDue(id);
    await until(async () => runsOf(id), (runs) => runs === 1, 40);
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    crash("worker");
    await until(() => find(bob, id), isFinished, 110);
    expect(runsOf(id)).toBe(1);
    expect(startedRuns("slow crashing daily")).toBe(1);
    await send(bob, "DELETE", `/schedules/${id}`, undefined, 204);
  }, 180_000);

  it("waits for the internet, before and during a run, and pays once", async () => {
    const id = await add(bob, { keyword: "slow offline daily", email: false });
    unplug("fake-services");
    try {
      makeDue(id);
      await new Promise((resolve) => setTimeout(resolve, 20_000));
      expect(runsOf(id)).toBe(0);
      expect((await find(bob, id)).error).toBeNull();
      plugIn("fake-services");
      await until(async () => startedRuns("slow offline daily"), (runs) => runs === 1, 40);
      unplug("fake-services");
      // Longer than the short pauses for other problems.
      await new Promise((resolve) => setTimeout(resolve, 20_000));
      expect((await find(bob, id)).searches[0]!.status).toBe("running");
    } finally {
      plugIn("fake-services");
    }
    const { searches } = await until(() => find(bob, id), isFinished);
    expect(searches[0]!.status).toBe("done");
    expect([runsOf(id), startedRuns("slow offline daily")]).toEqual([1, 1]);
    await send(bob, "DELETE", `/schedules/${id}`, undefined, 204);
  }, 180_000);

  it("sends an email later when the mail server is down", async () => {
    const carol = await prepare("carol.daily@example.com");
    const id = await add(carol);
    const waiting = `FROM queue.job WHERE name = 'alert' AND state = 'created'`;
    execFileSync("docker", ["stop", "-t", "1", "job-portal-test-mailpit-1"]);
    try {
      makeDue(id);
      await until(async () => Number(sql("portal_owner", `SELECT count(*) ${waiting}`)), (count) => count === 1);
      await send(carol, "POST", "/settings/alert-email", { email: "carol.other@example.com" }, 422);
      await send(carol, "POST", "/settings/alert-email/test", undefined, 422);
      expect(await send(carol, "GET", "/settings")).toMatchObject({ alertEmail: null, newAlertEmail: null });
    } finally {
      execFileSync("docker", ["start", "job-portal-test-mailpit-1"]);
    }
    const minutes = Number(sql("portal_owner", `SELECT extract(epoch FROM start_after - now()) / 60 ${waiting}`));
    expect(minutes).toBeGreaterThan(13);
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    sql("portal_owner", "UPDATE queue.job SET start_after = now() WHERE name = 'alert' AND state = 'created'");
    const read = () => emailsTo("carol.daily@example.com", "new job for you");
    expect(await until(read, (found) => found.length > 0)).toHaveLength(1);
    await send(carol, "POST", `/schedules/${id}/run`, undefined, 201);
    await until(() => find(carol, id), isFinished);
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    expect(await read()).toHaveLength(1);
  }, 180_000);

  it("stays quiet when switched off, and explains why a run could not start", async () => {
    const id = await add(bob);
    await send(bob, "PUT", `/schedules/${id}/enabled`, { enabled: false }, 204);
    makeDue(id);
    await new Promise((resolve) => setTimeout(resolve, 17_000));
    expect(runsOf(id)).toBe(0);

    await send(bob, "DELETE", "/credentials/apify", undefined, 204);
    await send(bob, "PUT", `/schedules/${id}/enabled`, { enabled: true }, 204);
    makeDue(id);
    const schedule = await until(() => find(bob, id), (found) => found.error !== null, 30);
    expect(schedule.error).toBe("Add your Apify key in Settings first");
    expect(new Date(schedule.nextRunAt).getTime()).toBeGreaterThan(Date.now());
    expect(runsOf(id)).toBe(0);

    // Once the problem is solved, a run by hand also clears the message.
    await send(bob, "PUT", "/credentials/apify", { secret: "apify-test-working-key" });
    await send(bob, "POST", `/schedules/${id}/run`, undefined, 201);
    expect((await until(() => find(bob, id), isFinished)).error).toBeNull();
    await send(bob, "DELETE", `/schedules/${id}`, undefined, 204);
  }, 120_000);

  it("checks input and allows five, even when sent together", async () => {
    await send(bob, "POST", "/schedules", { ...DAILY, time: "25:00" }, 400);
    await send(bob, "POST", "/schedules", { ...DAILY, maxJobs: 500 }, 400);
    const replies = await Promise.all(Array.from({ length: 8 }, () => bob.request("POST", "/api/schedules", DAILY)));
    expect(replies.filter((reply) => reply.status === 201)).toHaveLength(5);
  });
});

describe("the address for alerts", () => {
  const settings = (visitor: Visitor) =>
    send<{ alertEmail: string | null; newAlertEmail: string | null }>(visitor, "GET", "/settings");
  const ask = (visitor: Visitor, email: string, status = 204) =>
    send(visitor, "POST", "/settings/alert-email", { email }, status);
  const codeFor = async (email: string) =>
    new URL(await linkFromEmail(email, "Confirm this address")).searchParams.get("alertCode")!;
  const confirm = (visitor: Visitor, code: string, status = 204) =>
    send(visitor, "POST", "/settings/alert-email/confirm", { code }, status);

  it("is used only after its owner confirms it", async () => {
    const dave = await prepare("dave.daily@example.com");
    await ask(dave, "dave.alerts@example.com");
    expect(await settings(dave)).toMatchObject({ alertEmail: null, newAlertEmail: "dave.alerts@example.com" });
    await send(dave, "POST", "/settings/alert-email/test", undefined, 204);
    expect(await emailsTo("dave.daily@example.com", "Test email")).toHaveLength(1);

    const code = await codeFor("dave.alerts@example.com");
    expect(sql("portal_owner", "SELECT alert_code_hash FROM user_settings WHERE new_alert_email IS NOT NULL")).not.toContain(code);
    await confirm(alice, code, 400);
    await confirm(dave, "wrong", 400);
    await confirm(dave, code);
    await confirm(dave, code, 400);
    expect(await settings(dave)).toMatchObject({ alertEmail: "dave.alerts@example.com", newAlertEmail: null });

    makeDue(await add(dave));
    const alerts = () => emailsTo("dave.alerts@example.com", "new job for you");
    expect(await until(alerts, (found) => found.length > 0)).toHaveLength(1);
    expect(await emailsTo("dave.daily@example.com", "new job for you")).toEqual([]);

    await send(dave, "DELETE", "/settings/alert-email", undefined, 204);
    expect((await settings(dave)).alertEmail).toBeNull();
  }, 120_000);

  it("refuses old links, bad addresses and too many emails", async () => {
    await ask(alice, "not-an-address", 400);
    await ask(alice, "a@example.com, b@example.com", 400);
    await send(alice, "PUT", "/settings", { alertEmail: "unconfirmed@example.com" });
    expect((await settings(alice)).alertEmail).toBeNull();

    await ask(alice, "first.alerts@example.com");
    await ask(alice, "second.alerts@example.com");
    await confirm(alice, await codeFor("first.alerts@example.com"), 400);
    sql("portal_owner", "UPDATE user_settings SET alert_code_expires = now() WHERE new_alert_email = 'second.alerts@example.com'");
    await confirm(alice, await codeFor("second.alerts@example.com"), 400);

    const replies = await Promise.all(
      Array.from({ length: 6 }, () => alice.request("POST", "/api/settings/alert-email/test")),
    );
    expect(replies.filter(({ status }) => status === 204)).toHaveLength(3);
    expect(replies.filter(({ status }) => status === 429)).toHaveLength(3);
  });
});

describe("keeping daily searches private", () => {
  it("hides them on every route and in the database", async () => {
    const id = await add(alice);
    await send(bob, "PUT", `/schedules/${id}`, DAILY, 404);
    await send(bob, "PUT", `/schedules/${id}/enabled`, { enabled: false }, 404);
    await send(bob, "POST", `/schedules/${id}/run`, undefined, 404);
    await send(bob, "DELETE", `/schedules/${id}`, undefined, 404);
    expect(await find(bob, id)).toBeUndefined();

    const bobId = sql("portal_owner", `SELECT id FROM "user" WHERE email = 'bob.daily@example.com'`);
    const asBob = (query: string) => sql("portal_app", `BEGIN; SET LOCAL app.user_id = '${bobId}'; ${query}; COMMIT;`);
    expect(asBob(`SELECT count(*) FROM search_schedules WHERE id = '${id}'`)).toBe("0");
    expect(() => asBob(`UPDATE job_searches SET schedule_id = '${id}'`)).toThrow(/row-level security/);
  });

  it("lets the worker see only ids across users", () => {
    expect(sql("portal_app", "SELECT count(*) FROM search_schedules")).toBe("0");
    expect(sql("portal_owner", "SELECT pg_get_function_result('due_schedules'::regproc)")).toBe("TABLE(id uuid, user_id text)");
    expect(() => sql("portal_auth", "SELECT * FROM due_schedules()")).toThrow(/permission denied/);
  });
});
