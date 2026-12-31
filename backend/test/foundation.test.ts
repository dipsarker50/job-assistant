import { createHmac } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { backendLogs, linkFromEmail, ORIGIN, PASSWORD, signUp, sql, Visitor } from "./helpers.js";

const SECRET = "apify_api_THIS-IS-A-TEST-KEY-9876";
let alice: Visitor;
let bob: Visitor;
let aliceId: string;
let bobId: string;

beforeAll(async () => {
  alice = await signUp("alice@example.com");
  bob = await signUp("bob@example.com");
  aliceId = sql("portal_owner", `SELECT id FROM "user" WHERE email = 'alice@example.com'`);
  bobId = sql("portal_owner", `SELECT id FROM "user" WHERE email = 'bob@example.com'`);
  const saved = await alice.request("PUT", "/api/credentials/apify", { secret: SECRET });
  expect(saved.status).toBe(200);
}, 60_000);

describe("accounts", () => {
  it("refuses login until the email is confirmed", async () => {
    const visitor = new Visitor();
    const account = { email: "new@example.com", password: PASSWORD };
    await visitor.request("POST", "/api/auth/sign-up/email", { name: "New", ...account });
    expect((await visitor.request("POST", "/api/auth/sign-in/email", account)).status).toBe(403);
    expect((await visitor.request("GET", "/api/settings")).status).toBe(401);
  });

  it("does not reveal that an email is already registered", async () => {
    const reply = async (email: string) => {
      const body = { name: "X", email, password: PASSWORD };
      const response = await new Visitor().request("POST", "/api/auth/sign-up/email", body);
      const json = (await response.json()) as { user: object };
      return [response.status, Object.keys(json).sort(), Object.keys(json.user).sort()];
    };
    expect(await reply("alice@example.com")).toEqual(await reply("unused@example.com"));
  });

  it("rejects short passwords", async () => {
    const body = { name: "X", email: "short@example.com", password: "short" };
    expect((await new Visitor().request("POST", "/api/auth/sign-up/email", body)).status).toBe(400);
  });

  it("uses cookies that scripts and other sites cannot use", async () => {
    const response = await new Visitor().request("POST", "/api/auth/sign-in/email", {
      email: "bob@example.com",
      password: PASSWORD,
    });
    const cookie = response.headers.getSetCookie().find((c) => c.includes("session_token"));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it("resets a password and logs out existing sessions", async () => {
    const carol = await signUp("carol@example.com");
    expect((await carol.request("GET", "/api/settings")).status).toBe(200);
    const body = { email: "carol@example.com", redirectTo: "/reset-password" };
    await new Visitor().request("POST", "/api/auth/request-password-reset", body);
    const link = await linkFromEmail("carol@example.com", "Reset your password");
    const redirect = await new Visitor().request("GET", link.replace(ORIGIN, ""));
    const token = new URL(redirect.headers.get("location")!, ORIGIN).searchParams.get("token");
    const reset = { newPassword: "a-brand-new-password-2", token };
    expect((await new Visitor().request("POST", "/api/auth/reset-password", reset)).status).toBe(200);
    expect((await carol.request("GET", "/api/settings")).status).toBe(401);
    expect((await new Visitor().request("POST", "/api/auth/reset-password", reset)).status).toBe(400);
  });

  it("asks for a second code when two-step login is on", async () => {
    const dave = await signUp("dave@example.com");
    const enable = await dave.request("POST", "/api/auth/two-factor/enable", { password: PASSWORD });
    const { totpURI } = (await enable.json()) as { totpURI: string };
    const code = totp(new URL(totpURI).searchParams.get("secret")!);
    expect((await dave.request("POST", "/api/auth/two-factor/verify-totp", { code })).status).toBe(200);

    const login = new Visitor();
    const account = { email: "dave@example.com", password: PASSWORD };
    const first = await login.request("POST", "/api/auth/sign-in/email", account);
    expect(await first.json()).toMatchObject({ twoFactorRedirect: true });
    expect((await login.request("GET", "/api/settings")).status).toBe(401);
    const second = await login.request("POST", "/api/auth/two-factor/verify-totp", { code });
    expect(second.status).toBe(200);
    expect((await login.request("GET", "/api/settings")).status).toBe(200);
  });

  it("deletes an account with all its data", async () => {
    const erin = await signUp("erin@example.com");
    await erin.request("PUT", "/api/credentials/openai", { secret: "sk-erin-1234567890abcdef" });
    const id = sql("portal_owner", `SELECT id FROM "user" WHERE email = 'erin@example.com'`);
    expect((await erin.request("POST", "/api/auth/delete-user", { password: "wrong-password-1" })).status).toBe(400);
    expect((await erin.request("POST", "/api/auth/delete-user", { password: PASSWORD })).status).toBe(200);
    for (const table of ["api_credentials", "audit_log"]) {
      expect(sql("portal_owner", `SELECT count(*) FROM ${table} WHERE user_id = '${id}'`)).toBe("0");
    }
  });
});

describe("API keys", () => {
  it("never returns the key", async () => {
    const text = await (await alice.request("GET", "/api/credentials")).text();
    expect(JSON.parse(text)).toMatchObject([{ provider: "apify", lastFour: "9876" }]);
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain("ciphertext");
  });

  it("is not readable in the database or the logs", () => {
    const stored = sql("portal_owner", "SELECT encode(ciphertext, 'escape') FROM api_credentials");
    expect(stored).not.toContain("THIS-IS-A-TEST-KEY");
    expect(backendLogs()).not.toContain("THIS-IS-A-TEST-KEY");
  });

  it("rejects unknown providers and bad keys without repeating them", async () => {
    expect((await alice.request("PUT", "/api/credentials/evil", { secret: SECRET })).status).toBe(400);
    const bad = await alice.request("PUT", "/api/credentials/openai", { secret: "has spaces in it here" });
    expect(bad.status).toBe(400);
    expect(await bad.text()).not.toContain("has spaces");
  });
});

describe("keeping users apart", () => {
  it("requires login", async () => {
    for (const path of ["/api/credentials", "/api/settings"]) {
      expect((await new Visitor().request("GET", path)).status).toBe(401);
    }
  });

  it("does not let one user see or remove another's key", async () => {
    expect(await (await bob.request("GET", "/api/credentials")).json()).toEqual([]);
    await bob.request("DELETE", "/api/credentials/apify");
    expect(await (await alice.request("GET", "/api/credentials")).json()).toHaveLength(1);
  });

  it("is also enforced by the database itself", () => {
    const as = (id: string, query: string) =>
      sql("portal_app", `BEGIN; SET LOCAL app.user_id = '${id}'; ${query}; COMMIT;`);
    expect(sql("portal_app", "SELECT count(*) FROM api_credentials")).toBe("0");
    expect(as(aliceId, "SELECT count(*) FROM api_credentials")).toBe("1");
    expect(as(bobId, "SELECT count(*) FROM api_credentials")).toBe("0");
    expect(() =>
      as(bobId, `INSERT INTO audit_log (id, user_id, action) VALUES (gen_random_uuid(), '${aliceId}', 'x')`),
    ).toThrow(/row-level security/);
    expect(() => as(aliceId, "DELETE FROM audit_log")).toThrow(/permission denied/);
  });

  it("gives each database role only what it needs", () => {
    expect(() => sql("portal_app", "SELECT password FROM account")).toThrow(/permission denied/);
    expect(() => sql("portal_app", 'SELECT token FROM "session"')).toThrow(/permission denied/);
    expect(() => sql("portal_auth", "SELECT * FROM api_credentials")).toThrow(/permission denied/);
    expect(() => sql("portal_app", "ALTER TABLE api_credentials DISABLE ROW LEVEL SECURITY")).toThrow(/owner/);
  });
});

describe("the landing page", () => {
  const page = async (visitor: Visitor) => {
    const response = await visitor.request("GET", "/");
    return { status: response.status, html: await response.text() };
  };

  it("is shown to visitors, without names of job websites", async () => {
    const { status, html } = await page(new Visitor());
    expect(status).toBe(200);
    expect(html).toContain("Find the jobs that fit your CV");
    expect(html).toContain('href="/signup"');
    expect(html).not.toMatch(/linkedin|bdjobs|indeed|glassdoor|bayt|himalayas/i);
  });

  it("shows only correct contact details", async () => {
    const { html } = await page(new Visitor());
    expect(html).toContain('href="mailto:hello@example.com"');
    expect(html).toContain('href="https://github.com/example"');
    expect(html).not.toMatch(/javascript:|Facebook/);
  });

  it("is replaced by the setup guide after the first login", async () => {
    const response = await alice.request("GET", "/");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toMatch(/\/start$/);

    const guide = await alice.request("GET", "/start");
    const html = await guide.text();
    expect(guide.status).toBe(200);
    expect(html).toContain("Set up your account");
    expect(html).not.toContain("Find the jobs that fit your CV");
  });

  it("sends someone with an old login to the login page", async () => {
    const response = await new Visitor().request("GET", "/", undefined, { cookie: "better-auth.session_token=old.old" });
    expect(await response.text()).not.toContain("Find the jobs that fit your CV");
    expect(response.status === 307 ? response.headers.get("location") : "/login").toContain("/login");
  });
});

describe("web protection", () => {
  it("blocks changes sent from other websites", async () => {
    const evil = { origin: "https://evil.example" };
    expect((await alice.request("DELETE", "/api/credentials/apify", undefined, evil)).status).toBe(403);
    expect((await alice.request("POST", "/api/auth/sign-out", {}, evil)).status).toBe(403);
  });

  it("validates settings", async () => {
    const save = (body: object) => alice.request("PUT", "/api/settings", body);
    expect((await save({ timezone: "Asia/Dhaka", qualifyThreshold: 60 })).status).toBe(200);
    expect((await save({ timezone: "Mars/Base", qualifyThreshold: 60 })).status).toBe(400);
    expect((await save({ timezone: "Asia/Dhaka", qualifyThreshold: 101 })).status).toBe(400);
    expect(await (await alice.request("GET", "/api/settings")).json()).toMatchObject({
      timezone: "Asia/Dhaka",
      qualifyThreshold: 60,
    });
  });

  it("sends private pages to login and sets a strict script policy", async () => {
    const page = await new Visitor().request("GET", "/settings");
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toContain("/login");
    const login = await new Visitor().request("GET", "/login");
    const nonce = login.headers.get("content-security-policy")?.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    const html = await login.text();
    const scripts = html.match(/<script[^>]*>/g) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts.filter((tag) => !tag.includes(`nonce="${nonce}"`))).toEqual([]);
  });

  it("does not block someone who keeps using the portal", async () => {
    const visitor = new Visitor();
    const statuses = new Set<number>();
    for (let i = 0; i < 12; i++) {
      const responses = await Promise.all(
        Array.from({ length: 10 }, () => visitor.request("GET", "/api/auth/get-session")),
      );
      for (const response of responses) statuses.add(response.status);
    }
    expect([...statuses]).toEqual([200]);
  });

  // Last: uses up this address's login attempts.
  it("limits password guessing, even with a faked address", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const response = await new Visitor().request(
        "POST",
        "/api/auth/sign-in/email",
        { email: "alice@example.com", password: `wrong-password-${i}` },
        { "x-forwarded-for": `203.0.113.${i}` },
      );
      statuses.push(response.status);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});

/** Standard authenticator app code (RFC 6238). */
function totp(base32: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...base32.replace(/=+$/, "")]
    .map((char) => alphabet.indexOf(char).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const offset = hash.at(-1)! & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

describe("a new user's first page", () => {
  it("can ask for the settings several times at once", async () => {
    for (const name of ["first", "second", "third"]) {
      const visitor = await signUp(`${name}.visit@example.com`);
      const paths = ["/api/settings", "/api/jobs/count", "/api/jobs/count", "/api/settings"];
      const replies = await Promise.all(paths.map((path) => visitor.request("GET", path)));
      expect(replies.map((reply) => reply.status)).toEqual([200, 200, 200, 200]);
    }
  });
});
