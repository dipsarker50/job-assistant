import { beforeAll, describe, expect, it } from "vitest";
import { JAKE, MARKED, MODERN, PLAIN } from "../src/modules/cvs/latex/samples.js";
import { backendLogs, inContainer, send, signUp, sql, type Visitor } from "./helpers.js";

type Version = { id: string; number: number; error: string | null; errorLine: number | null };
type Block = { id: string; label: string; origin: string; editable: boolean; text: string };
type Cv = { id: string; source: string; versions: Version[]; blocks: Block[]; isDefault: boolean };

let alice: Visitor;
let bob: Visitor;

beforeAll(async () => {
  alice = await signUp("alice.cv@example.com");
  bob = await signUp("bob.cv@example.com");
}, 60_000);

async function addCv(visitor: Visitor, name: string, source: string) {
  const { id } = await send<{ id: string }>(visitor, "POST", "/cvs", { name, source }, 201);
  return send<Cv>(visitor, "GET", `/cvs/${id}`);
}
const article = (body: string) => `\\documentclass{article}\\begin{document}${body}\\end{document}`;

describe("CVs", () => {
  it.each(Object.entries({ JAKE, MARKED, MODERN, PLAIN }))("compiles a %s CV", async (name, source) => {
    const cv = await addCv(alice, name, source);
    expect(cv.versions[0]).toMatchObject({ number: 1, error: null });
    const pdf = await alice.request("GET", `/api/cvs/${cv.id}/versions/${cv.versions[0]!.id}/pdf`);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    expect(pdf.headers.get("x-frame-options")).not.toBe("DENY");
    expect(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
  }, 60_000);

  it("makes only the first CV the default, and moves it when asked", async () => {
    const defaults = async () => (await send<Cv[]>(alice, "GET", "/cvs")).filter((cv) => cv.isDefault);
    expect(await defaults()).toHaveLength(1);
    const other = (await send<Cv[]>(alice, "GET", "/cvs")).find((cv) => !cv.isDefault)!;
    await send(alice, "PUT", `/cvs/${other.id}`, { isDefault: true, tailorMode: "auto" });
    expect((await defaults()).map((cv) => cv.id)).toEqual([other.id]);
  });

  it("reports the line of a mistake and keeps the earlier PDF", async () => {
    const cv = await addCv(alice, "Mistake", PLAIN);
    const broken = PLAIN.replace("Developer with", "\\nosuchcommand Developer with");
    const line = broken.slice(0, broken.indexOf("\\nosuch")).split("\n").length;
    const saved = await send<Version>(alice, "POST", `/cvs/${cv.id}/versions`, { source: broken }, 201);
    expect(saved).toMatchObject({ number: 2, errorLine: line });
    expect(saved.error).toMatch(/undefined control sequence/i);
    const pdf = await alice.request("GET", `/api/cvs/${cv.id}/versions/${cv.versions[0]!.id}/pdf`);
    expect(pdf.status).toBe(200);
  }, 60_000);

  it("refuses text that is not LaTeX and files that are too large", async () => {
    await send(alice, "POST", "/cvs", { name: "x", source: "hello" }, 400);
    await send(alice, "POST", "/cvs", { name: "x", source: article("a".repeat(210_000)) }, 400);
  });
});

describe("choosing what may change", () => {
  it("saves ticked parts and hand-made selections, and refuses locked facts", async () => {
    const cv = await addCv(bob, "Mine", JAKE);
    const [first] = cv.blocks;
    const saved = await send<Block[]>(bob, "PUT", `/cvs/${cv.id}/blocks`, { editable: [first!.id] });
    expect(saved.filter((block) => block.editable).map((block) => block.id)).toEqual([first!.id]);

    const start = cv.source.indexOf("American International University");
    const add = [{ start, end: start + 33 }];
    await send(bob, "PUT", `/cvs/${cv.id}/blocks`, { editable: [], add }, 400);

    // The choice survives an edit elsewhere in the CV.
    const source = cv.source.replace("AgriMarket", "AgriMarket Two");
    await send(bob, "POST", `/cvs/${cv.id}/versions`, { source }, 201);
    const after = await send<Cv>(bob, "GET", `/cvs/${cv.id}`);
    const ticked = after.blocks.filter((block) => block.editable).map((block) => block.label);
    expect(ticked).toContain(first!.label);
    expect(ticked).not.toContain("Skills");
  }, 60_000);
});

describe("reading facts with AI", () => {
  const useKey = (secret: string) => send(bob, "PUT", "/credentials/openai", { secret });

  it("explains what is missing, then reads facts and waits for confirmation", async () => {
    const [cv] = await send<Cv[]>(bob, "GET", "/cvs");
    const extract = `/cvs/${cv!.id}/profile/extract`;
    expect(await send(bob, "POST", extract, undefined, 422)).toMatchObject({ message: /Settings/ });
    await useKey("sk-test-working-key-123");
    expect(await send(bob, "GET", "/ai/models/openai")).toEqual(["test/model-a", "test/model-b"]);
    await send(bob, "PUT", "/settings", { aiProvider: "openai", aiModel: "test/model-a" });

    const result = await send<{ profile: { skills: string[] }; profileConfirmedAt: null }>(bob, "POST", extract, undefined, 201);
    expect(result.profileConfirmedAt).toBeNull();
    // The fake AI also claims "Kubernetes", which this CV never mentions.
    expect(result.profile.skills).toEqual(["Python", "SQL"]);
    const confirmed = await send<{ profileConfirmedAt: string }>(bob, "PUT", `/cvs/${cv!.id}/profile`, result.profile);
    expect(confirmed.profileConfirmedAt).toBeTruthy();
  });

  it("handles rejected keys, unusable answers and redirects without leaking the key", async () => {
    const [cv] = await send<Cv[]>(bob, "GET", "/cvs");
    for (const [key, message] of [
      ["sk-test-rejected-key-1", /did not accept your key/],
      ["sk-test-nonsense-key-1", /could not be used/],
      ["sk-test-redirect-key-1", /did not answer/],
    ] as const) {
      await useKey(key);
      const reply = await send<{ message: string }>(bob, "POST", `/cvs/${cv!.id}/profile/extract`, undefined, 422);
      expect(reply.message).toMatch(message);
      expect(reply.message).not.toContain(key);
      expect(backendLogs()).not.toContain(key);
    }
  });

  it.each([
    ["gemini", "test/model-a"],
    ["claude", "test/claude-a"],
  ])("also works with %s", async (aiProvider, aiModel) => {
    const [cv] = await send<Cv[]>(bob, "GET", "/cvs");
    await send(bob, "PUT", `/credentials/${aiProvider}`, { secret: "test-working-key-123" });
    expect(await send(bob, "GET", `/ai/models/${aiProvider}`)).toContain(aiModel);
    await send(bob, "PUT", "/settings", { aiProvider, aiModel });
    const { profile } = await send<{ profile: { skills: string[] } }>(bob, "POST", `/cvs/${cv!.id}/profile/extract`, undefined, 201);
    expect(profile.skills).toEqual(["Python", "SQL"]);
  });

  it("explains Claude's problems without leaking the key", async () => {
    const [cv] = await send<Cv[]>(bob, "GET", "/cvs");
    for (const [key, message] of [
      ["claude-test-rejected-key-1", /Claude did not accept your key/],
      ["claude-test-nocredit-key-1", /no credit left/],
      ["claude-test-declined-key-1", /Claude declined/],
      ["claude-test-nonsense-key-1", /could not be used/],
      ["claude-test-redirect-key-1", /Claude did not answer/],
    ] as const) {
      await send(bob, "PUT", "/credentials/claude", { secret: key });
      const reply = await send<{ message: string }>(bob, "POST", `/cvs/${cv!.id}/profile/extract`, undefined, 422);
      expect(reply.message).toMatch(message);
      expect(reply.message).not.toContain(key);
      expect(backendLogs()).not.toContain(key);
    }
  });
});

describe("the backup AI", () => {
  const extract = async (status: number) => {
    const [cv] = await send<Cv[]>(bob, "GET", "/cvs");
    return send<{ message?: string }>(bob, "POST", `/cvs/${cv!.id}/profile/extract`, undefined, status);
  };
  const useKeys = async (main: string, backup: string) => {
    await send(bob, "PUT", "/credentials/openrouter", { secret: main });
    await send(bob, "PUT", "/credentials/tokenharbor", { secret: backup });
  };

  it("takes over when the main AI fails, only if the user chose one", async () => {
    await useKeys("openrouter-always-limited-1", "harbor-working-key-1");
    await send(bob, "PUT", "/settings", { aiProvider: "openrouter", aiModel: "test/model-a:free" });
    expect((await extract(422)).message).toBe("OpenRouter says you have reached a limit. Try again later.");
    const chosen = { backupProvider: "tokenharbor", backupModel: "test/model-b:free" };
    expect(await send(bob, "PUT", "/settings", chosen)).toMatchObject(chosen);
    await extract(201);
    await useKeys("openrouter-nonsense-key-1", "harbor-working-key-1");
    await extract(201);

    await useKeys("openrouter-always-limited-1", "harbor-nonsense-key-1");
    expect((await extract(422)).message).toBe(
      "OpenRouter says you have reached a limit. TokenHarbor gave an answer that could not be used. Try again later.",
    );

    await useKeys("openrouter-always-limited-1", "harbor-always-limited-1");
    expect((await extract(422)).message).toMatch(/^Both of your AI providers/);
    await useKeys("openrouter-always-limited-1", "harbor-working-key-1");
    await send(bob, "PUT", "/settings", { backupProvider: null, backupModel: null });
    expect((await extract(422)).message).toMatch(/OpenRouter says/);
  });

  it("does not hide a wrong key", async () => {
    await send(bob, "PUT", "/settings", { backupProvider: "tokenharbor", backupModel: "test/model-b:free" });
    await useKeys("openrouter-rejected-key-1", "harbor-working-key-1");
    expect((await extract(422)).message).toBe("OpenRouter did not accept your key");
    await send(bob, "GET", "/ai/models/openrouter", undefined, 422);
    await useKeys("openrouter-always-limited-1", "harbor-rejected-key-1");
    expect((await extract(422)).message).toBe("TokenHarbor did not accept your key");
    await useKeys("openrouter-working-key-1", "harbor-rejected-key-1");
    await extract(201);
    expect(await send(bob, "GET", "/ai/models/openrouter")).toContain("test/model-a");
    expect(backendLogs()).not.toMatch(/openrouter-(always|rejected|working|nonsense)|harbor-(always|rejected|working)|Sponsored/);
  });

  it("accepts only providers it knows", async () => {
    await send(bob, "PUT", "/settings", { backupProvider: "https://evil.example" }, 400);
  });
});

describe("keeping CVs private", () => {
  it("hides one user's CVs from another on every route", async () => {
    const [mine] = await send<Cv[]>(alice, "GET", "/cvs");
    const base = `/cvs/${mine!.id}`;
    const version = `${base}/versions/${mine!.versions[0]!.id}`;
    const profile = { skills: [], experience: [], education: [], projects: [], other: [] };
    for (const [method, path, body] of [
      ["GET", base],
      ["PUT", base, { name: "stolen" }],
      ["DELETE", base],
      ["GET", version],
      ["GET", `${version}/pdf`],
      ["POST", `${base}/versions`, { source: PLAIN }],
      ["PUT", `${base}/blocks`, { editable: [] }],
      ["PUT", `${base}/profile`, profile],
      ["POST", `${base}/profile/extract`],
    ] as const) {
      const response = await bob.request(method, `/api${path}`, body);
      expect(response.status, `${method} ${path}`).toBeGreaterThanOrEqual(404);
      expect(response.status, `${method} ${path}`).toBeLessThan(423);
    }
    expect((await send<Cv[]>(alice, "GET", "/cvs")).some((cv) => cv.id === mine!.id)).toBe(true);
  });

  it("is also enforced by the database", async () => {
    const id = (email: string) => sql("portal_owner", `SELECT id FROM "user" WHERE email = '${email}'`);
    const [mine] = await send<Cv[]>(alice, "GET", "/cvs");
    const asBob = (query: string) =>
      sql("portal_app", `BEGIN; SET LOCAL app.user_id = '${id("bob.cv@example.com")}'; ${query}; COMMIT;`);
    expect(asBob(`SELECT count(*) FROM cvs WHERE id = '${mine!.id}'`)).toBe("0");
    expect(asBob(`SELECT count(*) FROM cv_versions WHERE cv_id = '${mine!.id}'`)).toBe("0");
    // Bob may not attach a version of his own to Alice's CV.
    expect(() =>
      asBob(
        `INSERT INTO cv_versions (id, user_id, cv_id, number, source) VALUES (gen_random_uuid(), '${id("bob.cv@example.com")}', '${mine!.id}', 99, 'x')`,
      ),
    ).toThrow(/row-level security/);
  });
});

describe("hostile LaTeX", () => {
  const attack = async (body: string) => {
    const { id } = await send<{ id: string }>(alice, "POST", "/cvs", { name: "attack", source: article(body) }, 201);
    const cv = await send<Cv>(alice, "GET", `/cvs/${id}`);
    await send(alice, "DELETE", `/cvs/${id}`, undefined, 204);
    return cv.versions[0]!;
  };

  it("never runs shell commands", async () => {
    await attack("\\immediate\\write18{touch /tmp/pwned}\\immediate\\openout3=|\"touch /tmp/pwned\" x");
    await attack("\\input|\"touch /tmp/pwned\" x");
    expect(inContainer("latex", "ls /tmp")).toBe("");
  }, 60_000);

  it("stops endless loops, endless output and memory hogs", async () => {
    for (const body of [
      "\\def\\x{\\x}\\x",
      "\\loop\\iftrue\\repeat",
      "\\def\\x{x\\par\\x}\\x",
      "\\newwrite\\f\\immediate\\openout\\f=big.txt \\def\\x{\\immediate\\write\\f{aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa}\\x}\\x",
      "\\def\\x#1{\\x{#1#1}}\\x{aaaaaaaa}",
    ]) {
      expect((await attack(body)).error, body).toBeTruthy();
    }
    expect(inContainer("latex", "ls /tmp")).toBe("");
    // And the compiler still works for the next person.
    expect((await attack("Hello")).error).toBeNull();
  }, 120_000);

  it("has nothing worth stealing and no way out", () => {
    const environment = inContainer("latex", "cat /proc/1/environ | tr '\\0' '\\n'");
    expect(environment).not.toMatch(/PASSWORD|SECRET|KEY|DATABASE/);
    expect(inContainer("latex", "id -u")).not.toBe("0");
    expect(inContainer("latex", "touch /app/x")).toMatch(/Read-only/);
    expect(inContainer("latex", "wget -T 3 -qO- http://1.1.1.1")).toMatch(/unreachable|timed out|bad address/);
    for (const host of ["postgres:5432", "mailpit:8025", "frontend:3000"]) {
      expect(inContainer("latex", `wget -T 3 -qO- http://${host}`)).toMatch(/bad address/);
    }
  }, 60_000);
});
