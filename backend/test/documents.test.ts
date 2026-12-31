import { beforeAll, describe, expect, it } from "vitest";
import { JAKE } from "../src/modules/cvs/latex/samples.js";
import { PHOTO } from "./files.js";
import { crash, ORIGIN, send, signUp, sql, type Visitor } from "./helpers.js";

type Part = { id: string; accepted: boolean; warnings: string[]; changes: { before: string; after: string }[] };
type Document = {
  id: string;
  kind: string;
  name: string;
  status: string;
  error: string | null;
  approvedAt: string | null;
  draft: { parts: Part[]; unchanged: string[]; text: string; warnings: string[] };
};
type Block = { id: string; label: string };

const PROFILE = { skills: ["Python", "SQL"], experience: [], education: [], projects: [], other: [] };
let alice: Visitor;
let bob: Visitor;
let cvId: string;
let blocks: Block[];

async function prepare(email: string) {
  const visitor = await signUp(email);
  await send(visitor, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
  await send(visitor, "PUT", "/settings", { aiProvider: "openai", aiModel: "test/model-a" });
  const { id } = await send<{ id: string }>(visitor, "POST", "/cvs", { name: "CV", source: JAKE }, 201);
  await send(visitor, "PUT", `/cvs/${id}/profile`, PROFILE);
  return { visitor, id };
}

async function addJob(visitor: Visitor, title: string, text = ""): Promise<string> {
  const post = `Title: ${title}\nWe need a developer who knows SQL well. Please apply soon. ${text}`;
  return (await send<{ id: string }>(visitor, "POST", "/jobs/paste", { text: post }, 201)).id;
}

async function settle(visitor: Visitor, id: string, seconds = 30): Promise<Document> {
  for (let i = 0; i < seconds * 2; i++) {
    const document = await send<Document>(visitor, "GET", `/documents/${id}`);
    if (document.status !== "pending") return document;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Writing did not finish");
}

async function write(visitor: Visitor, jobId: string, kind: "cv" | "letter", body: object): Promise<Document> {
  const { id } = await send<{ id: string }>(visitor, "POST", `/jobs/${jobId}/documents/${kind}`, body, 201);
  return settle(visitor, id);
}
const latexOf = async (id: string) => (await alice.request("GET", `/api/documents/${id}/latex`)).text();
const isPdf = async (response: Response) =>
  Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString() === "%PDF-";

beforeAll(async () => {
  ({ visitor: alice, id: cvId } = await prepare("alice.docs@example.com"));
  ({ visitor: bob } = await prepare("bob.docs@example.com"));
  ({ blocks } = await send<{ blocks: Block[] }>(alice, "GET", `/cvs/${cvId}`));
}, 90_000);

describe("CVs for a job", () => {
  it("changes only the chosen part, and only after approval", async () => {
    const jobId = await addJob(alice, "Normal");
    const objective = blocks.find((block) => block.label === "Career Objective")!;
    const cv = await write(alice, jobId, "cv", { mode: "manual", blockIds: [objective.id] });
    expect(cv).toMatchObject({ status: "ready", approvedAt: null });
    const listed = async () =>
      (await send<{ items: { id: string; cv: unknown; cvDocument: unknown }[] }>(alice, "GET", "/jobs")).items.find(
        (job) => job.id === jobId,
      );
    expect(await listed()).toMatchObject({
      cv: { name: "CV" },
      cvDocument: { id: cv.id, status: "ready", approvedAt: null },
    });
    expect(cv.draft.parts.map((part) => part.id)).toEqual([objective.id]);
    await send(alice, "GET", `/documents/${cv.id}/file`, undefined, 404);
    await send(alice, "GET", `/documents/${cv.id}/latex`, undefined, 404);

    await send(alice, "PUT", `/documents/${cv.id}/cv`, { accept: [objective.id] }, 204);
    const before = "Motivated graduate with research experience.";
    expect(await latexOf(cv.id)).toBe(JAKE.replace(before, `${before} with care`));
    const file = await alice.request("GET", `/api/documents/${cv.id}/file`);
    expect(file.headers.get("content-disposition")).toContain('inline; filename="CV - Gamma.pdf"');
    expect(await isPdf(file)).toBe(true);
    expect(await listed()).toMatchObject({ cvDocument: { approvedAt: expect.any(String) } });

    // Unticked: back to the original. The CV itself never changed.
    await send(alice, "PUT", `/documents/${cv.id}/cv`, { accept: [] }, 204);
    expect(await latexOf(cv.id)).toBe(JAKE);
    expect((await send<{ source: string }>(alice, "GET", `/cvs/${cvId}`)).source).toBe(JAKE);
  }, 60_000);

  it("prints the uploaded photo", async () => {
    const source = JAKE.replace("\\begin{document}", "\\begin{document}\\includegraphics[width=2cm]{C:/me/my photo.jpg}").replace(
      "\\usepackage{latexsym}",
      "\\usepackage{latexsym}\\usepackage{graphicx}",
    );
    const { id } = await send<{ id: string }>(alice, "POST", "/cvs", { name: "Photo", source }, 201);
    await send(alice, "PUT", `/cvs/${id}/profile`, PROFILE);
    expect((await alice.upload(`/api/cvs/${id}/photos/1`, PHOTO, "PUT")).status).toBe(200);
    const cv = await write(alice, await addJob(alice, "Photo"), "cv", { cvId: id });
    await send(alice, "PUT", `/documents/${cv.id}/cv`, { accept: cv.draft.parts.map((part) => part.id) }, 204);
    const pdf = Buffer.from(await (await alice.request("GET", `/api/documents/${cv.id}/file`)).arrayBuffer());
    expect(pdf.toString("latin1").split("/Subtype/Image")).toHaveLength(2);
    expect(await latexOf(cv.id)).toContain("\\includegraphics[width=2cm]{photo-1.jpg}");
  }, 90_000);

  it("writes a letter from an uploaded CV, but never changes that CV", async () => {
    const text = `Dana Upload\ndana@example.com\n${"I know Python and SQL well. ".repeat(6)}`;
    const { id } = await send<{ id: string }>(alice, "POST", "/cvs/text", { name: "Mine", text }, 201);
    await send(alice, "PUT", `/cvs/${id}/profile`, PROFILE);
    const jobId = await addJob(alice, "Upload Developer");
    await send(alice, "POST", `/jobs/${jobId}/documents/cv`, { cvId: id }, 422);
    expect((await write(alice, jobId, "letter", { cvId: id, name: "Dana" })).status).toBe("ready");

    // The job list tells which kind of CV gave the score.
    await send(alice, "POST", `/jobs/${jobId}/score`, { cvId: id }, 204);
    const { items } = await send<{ items: { id: string; cv: unknown }[] }>(alice, "GET", "/jobs");
    expect(items.find((job) => job.id === jobId)!.cv).toMatchObject({ id, name: "Mine", kind: "file" });
  }, 60_000);

  it("lets AI choose from the ticked parts", async () => {
    const cv = await write(alice, await addJob(alice, "Auto"), "cv", { mode: "auto" });
    expect(cv.draft.parts).toHaveLength(1);
    expect(cv.draft.unchanged).toHaveLength(blocks.length - 1);
  }, 40_000);

  it("leaves invented skills unticked and names them", async () => {
    const cv = await write(alice, await addJob(alice, "Liar", "MAKE-UP"), "cv", { mode: "manual" });
    expect(cv.draft.parts).toHaveLength(blocks.length);
    for (const part of cv.draft.parts) expect(part).toMatchObject({ accepted: false, warnings: ["Kubernetes"] });
  }, 40_000);

  it("asks AI once to correct itself", async () => {
    const cv = await write(alice, await addJob(alice, "Fixed", "ONE-MISTAKE"), "cv", { mode: "manual" });
    for (const part of cv.draft.parts) expect(part).toMatchObject({ accepted: true, warnings: [] });
  }, 40_000);

  it("keeps the original where an answer breaks the fixed text", async () => {
    const cv = await write(alice, await addJob(alice, "Marks", "BREAK-MARKS"), "cv", { mode: "manual" });
    expect(cv.draft.unchanged).toEqual(expect.arrayContaining(["Projects: AgriMarket", "Skills"]));
  }, 40_000);

  it("prints LaTeX commands from AI as plain text", async () => {
    const cv = await write(alice, await addJob(alice, "Attack", "INJECT"), "cv", { mode: "manual" });
    await send(alice, "PUT", `/documents/${cv.id}/cv`, { accept: cv.draft.parts.map((part) => part.id) }, 204);
    const latex = await latexOf(cv.id);
    expect(latex).toContain("\\textbackslash{}input\\{/etc/passwd\\} \\}\\$");
    expect(latex).not.toContain("\\input{/etc");
  }, 60_000);

  it("explains problems and refuses unknown parts", async () => {
    const jobId = await addJob(alice, "Problems");
    await send(alice, "POST", `/jobs/${jobId}/documents/cv`, { blockIds: ["nope"] }, 422);
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-rejected-key-1" });
    const cv = await write(alice, jobId, "cv", {});
    expect(cv).toMatchObject({ status: "failed", error: "OpenAI did not accept your key" });
    await send(alice, "PUT", `/documents/${cv.id}/cv`, { accept: [] }, 409);
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
  }, 40_000);

  it("writes one CV at a time for a job and continues after a crash", async () => {
    const jobId = await addJob(alice, "Slow", "SLOW-ANSWER");
    const replies = await Promise.all(
      [1, 2, 3].map(() => alice.request("POST", `/api/jobs/${jobId}/documents/cv`, { cvId })),
    );
    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409, 409]);
    const { id } = (await replies.find((reply) => reply.status === 201)!.json()) as { id: string };
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    crash("worker");
    expect(await settle(alice, id, 120)).toMatchObject({ status: "ready" });
  }, 180_000);
});

describe("reaching the AI's limit", () => {
  const waiting = (id: string) =>
    expect
      .poll(async () => (await send<Document>(alice, "GET", `/documents/${id}`)).error, { timeout: 20_000, interval: 300 })
      .toMatch(/continue by itself/);
  const start = async (jobId: string, kind: "cv" | "letter") =>
    (await send<{ id: string }>(alice, "POST", `/jobs/${jobId}/documents/${kind}`, kind === "cv" ? { cvId } : { cvId, name: "A" }, 201)).id;

  it("waits, says so, and continues by itself, even after a crash", async () => {
    const jobId = await addJob(alice, "Limited");
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-limited-docs-key-1" });
    const ids = [await start(jobId, "cv"), await start(jobId, "letter")];
    for (const id of ids) await waiting(id);
    const { items } = await send<{ items: { id: string; cvDocument: unknown }[] }>(alice, "GET", "/jobs");
    expect(items.find((job) => job.id === jobId)!.cvDocument).toMatchObject({ status: "pending", error: expect.any(String) });
    crash("worker");
    for (const id of ids) expect(await settle(alice, id, 60)).toMatchObject({ status: "ready", error: null });
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
  }, 120_000);

  it("can be deleted while it waits", async () => {
    const jobId = await addJob(alice, "Always limited");
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-always-limited-1" });
    const id = await start(jobId, "cv");
    await waiting(id);
    // Longer than writing ever takes, but it still waits.
    sql("portal_owner", `UPDATE documents SET created_at = now() - interval '3 hours' WHERE id = '${id}'`);
    expect((await send<Document>(alice, "GET", `/documents/${id}`)).status).toBe("pending");
    await send(alice, "POST", `/jobs/${jobId}/documents/cv`, { cvId }, 409);
    await send(alice, "DELETE", `/documents/${id}`, undefined, 204);
    await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
    expect((await write(alice, jobId, "cv", { cvId })).status).toBe("ready");
  }, 90_000);
});

describe("cover letters", () => {
  it("can be edited, and prints anything typed as plain text", async () => {
    const letter = await write(alice, await addJob(alice, "Letter"), "letter", { name: "Alice Example" });
    expect(letter.draft.text).toMatch(/^\d+ \w+ \d{4}\n\nDear Hiring Manager,\n\n/);
    expect(letter.draft.text).toMatch(/Sincerely,\nAlice Example$/);
    expect(letter.draft.warnings).toContain("Kubernetes");

    const text = `${letter.draft.text}\n\n[x] 50% $a_b^2 ~ # \\end{document} {`;
    await send(alice, "PUT", `/documents/${letter.id}/letter`, { text }, 204);
    expect(await isPdf(await alice.request("GET", `/api/documents/${letter.id}/file`))).toBe(true);
    expect((await send<Document>(alice, "GET", `/documents/${letter.id}`)).draft.text).toBe(text);
    await send(alice, "PUT", `/documents/${letter.id}/letter`, { text: "বাংলা" }, 400);
    await send(alice, "PUT", `/documents/${letter.id}/cv`, { accept: [] }, 404);
  }, 60_000);
});

describe("uploads, notes and history", () => {
  const upload = (visitor: Visitor, jobId: string, name: string, content: Buffer) =>
    visitor.upload(`/api/jobs/${jobId}/documents/upload?name=${encodeURIComponent(name)}`, content);

  it("keeps files, always as downloads, and refuses disguised or large ones", async () => {
    const jobId = await addJob(alice, "Files");
    const pdf = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(2_000_000, 1)]);
    const saved = await upload(alice, jobId, "../সনদ \"x\".pdf", pdf);
    expect(saved.status).toBe(201);
    const { id } = (await saved.json()) as { id: string };
    const file = await alice.request("GET", `/api/documents/${id}/file`);
    expect(file.headers.get("content-disposition")).toMatch(/^attachment; filename="[\w .-]+"; filename\*=UTF-8''/);
    expect(file.headers.get("x-content-type-options")).toBe("nosniff");
    expect(Buffer.from(await file.arrayBuffer()).equals(pdf)).toBe(true);

    expect((await upload(alice, jobId, "page.pdf", Buffer.from("<script>alert(1)</script>"))).status).toBe(400);
    expect((await upload(alice, jobId, "page.html", Buffer.from("%PDF-"))).status).toBe(400);
    expect((await upload(alice, jobId, "big.pdf", Buffer.alloc(5_500_000, "%PDF-"))).status).toBe(413);
    await send(alice, "DELETE", `/documents/${id}`, undefined, 204);
    await send(alice, "GET", `/documents/${id}`, undefined, 404);
  }, 40_000);

  it("limits the number of files, even when sent together", async () => {
    const jobId = await addJob(alice, "Many");
    const replies = await Promise.all(
      Array.from({ length: 24 }, (_, i) => upload(alice, jobId, `${i}.pdf`, Buffer.from("%PDF-1.7"))),
    );
    expect(replies.filter((reply) => reply.status === 201)).toHaveLength(20);
  }, 40_000);

  it("saves notes and remembers status changes", async () => {
    const jobId = await addJob(alice, "Notes");
    await send(alice, "PUT", `/jobs/${jobId}`, { notes: "Call <b>Monday</b>" }, 204);
    for (const status of ["applied", "applied", "interview"]) {
      await send(alice, "PUT", `/jobs/${jobId}`, { status }, 204);
    }
    const job = await send<{ notes: string; history: { status: string }[] }>(alice, "GET", `/jobs/${jobId}`);
    expect(job.notes).toBe("Call <b>Monday</b>");
    expect(job.history.map((item) => item.status)).toEqual(["applied", "interview"]);
  }, 40_000);
});

describe("keeping documents private", () => {
  it("hides them from other users on every route and in the database", async () => {
    const jobId = await addJob(alice, "Private");
    const { id } = await write(alice, jobId, "letter", { name: "Alice" });
    await send(alice, "PUT", `/documents/${id}/letter`, { text: "Hello" }, 204);

    for (const path of [`/documents/${id}`, `/documents/${id}/file`, `/documents/${id}/latex`, `/jobs/${jobId}/documents`]) {
      await send(bob, "GET", path, undefined, 404);
    }
    await send(bob, "PUT", `/documents/${id}/letter`, { text: "Mine" }, 404);
    await send(bob, "PUT", `/documents/${id}/cv`, { accept: [] }, 404);
    await send(bob, "DELETE", `/documents/${id}`, undefined, 404);
    await send(bob, "POST", `/jobs/${jobId}/documents/cv`, {}, 404);
    await send(bob, "POST", `/jobs/${jobId}/documents/letter`, { name: "Bob" }, 404);
    expect((await bob.upload(`/api/jobs/${jobId}/documents/upload?name=a.pdf`, Buffer.from("%PDF-"))).status).toBe(404);
    const bobJob = await addJob(bob, "Mine");
    await send(bob, "POST", `/jobs/${bobJob}/documents/cv`, { cvId }, 422);
    expect((await fetch(`${ORIGIN}/api/documents/${id}/file`)).status).toBe(401);

    const bobId = sql("portal_owner", `SELECT id FROM "user" WHERE email = 'bob.docs@example.com'`);
    const asBob = (query: string) => sql("portal_app", `BEGIN; SET LOCAL app.user_id = '${bobId}'; ${query}; COMMIT;`);
    expect(asBob(`SELECT count(*) FROM documents WHERE id = '${id}'`)).toBe("0");
    expect(() =>
      asBob(`INSERT INTO documents (id, user_id, job_id, kind, name) VALUES (gen_random_uuid(), '${bobId}', '${jobId}', 'upload', 'x')`),
    ).toThrow(/row-level security/);
    expect(() => sql("portal_auth", "SELECT count(*) FROM documents")).toThrow(/permission denied/);
  }, 60_000);
});
