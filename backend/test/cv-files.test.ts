import { beforeAll, describe, expect, it } from "vitest";
import { LOCKED_PDF, PHOTO, PNG, wordFile, wordText } from "./files.js";
import { inContainer, send, signUp, sql, type Visitor } from "./helpers.js";

type Cv = {
  id: string;
  name: string;
  design: string | null;
  source: string;
  profile: { skills: string[] } | null;
  contact: Record<string, unknown> | null;
  profileConfirmedAt: string | null;
  files: { kind: string; name: string }[];
  versions: { id: string; number: number; error: string | null }[];
};

const FACTS = "I know Python and SQL well, and I explain data to people in plain words.";
const LINES = ["Zoë Rahman", "zoe.r@example.com, +880 1712-345678, linkedin.com/in/zoe-r", FACTS, "Papaya Studio, 2022 – 2024"];
const latex = (body: string) =>
  `\\documentclass{article}\\usepackage{graphicx}\\begin{document}${body}\\end{document}`;

let alice: Visitor;
let bob: Visitor;

beforeAll(async () => {
  alice = await signUp("alice.files@example.com");
  bob = await signUp("bob.files@example.com");
  await send(alice, "PUT", "/credentials/openai", { secret: "sk-test-working-key-123" });
  await send(alice, "PUT", "/settings", { aiProvider: "openai", aiModel: "test/model-a" });
}, 60_000);

const getCv = (id: string) => send<Cv>(alice, "GET", `/cvs/${id}`);
const newest = async (id: string) => (await getCv(id)).versions[0]!;
const addLatex = async (body: string) =>
  (await send<{ id: string }>(alice, "POST", "/cvs", { name: "LaTeX", source: latex(body) }, 201)).id;
const drop = (id: string) => send(alice, "DELETE", `/cvs/${id}`, undefined, 204);
const putPicture = async (id: string, name: string, content: Buffer) =>
  (await alice.upload(`/api/cvs/${id}/pictures/${encodeURIComponent(name)}`, content, "PUT")).status;
const rebuild = (id: string) => send(alice, "POST", `/cvs/${id}/rebuild`, undefined, 201);
async function pdfOf(id: string): Promise<Buffer> {
  const response = await alice.request("GET", `/api/cvs/${id}/versions/${(await newest(id)).id}/pdf`);
  return Buffer.from(await response.arrayBuffer());
}
async function upload(name: string, content: Buffer) {
  const response = await alice.upload(`/api/cvs/import?name=${encodeURIComponent(name)}`, content);
  const reply = (await response.json()) as { id: string; message: string };
  return { status: response.status, ...reply };
}

describe("pictures in LaTeX CVs", () => {
  it("names a missing picture, and works once it is added, also in a folder", async () => {
    const id = await addLatex("Hi \\includegraphics[width=2cm]{images/me.jpg}");
    expect((await newest(id)).error).toMatch(/images\/me\.jpg is missing/);
    expect(await putPicture(id, "me.jpg", PHOTO)).toBe(204);
    await rebuild(id);
    expect(await newest(id)).toMatchObject({ number: 1, error: null });
    expect((await pdfOf(id)).toString("latin1")).toContain("/Subtype/Image");

    await send(alice, "DELETE", `/cvs/${id}/pictures/me.jpg`, undefined, 204);
    await rebuild(id);
    expect(await newest(id)).toMatchObject({ number: 2, error: expect.stringMatching(/missing/) });
    await drop(id);
  }, 60_000);

  it("refuses files that are not pictures, bad names, large files and a sixth picture", async () => {
    const id = await addLatex("Hi");
    expect(await putPicture(id, "a.jpg", PNG)).toBe(400);
    expect(await putPicture(id, "a.jpg", Buffer.from("<svg/>"))).toBe(400);
    for (const name of ["../a.jpg", "a.tex", ".jpg", "a.pdf"]) expect(await putPicture(id, name, PHOTO)).toBe(400);
    expect(await putPicture(id, "a.jpg", Buffer.concat([PHOTO, Buffer.alloc(1_000_001)]))).toBe(400);
    const together = await Promise.all([1, 2, 3, 4, 5, 6, 7].map((n) => putPicture(id, `${n}.png`, PNG)));
    expect(together.filter((status) => status === 204)).toHaveLength(5);
    // Replacing one is still possible.
    const [first] = (await getCv(id)).files;
    expect(await putPicture(id, first!.name, PNG)).toBe(204);
    await drop(id);
  }, 60_000);
});

describe("CVs from a PDF or Word file", () => {
  it("reads a PDF, keeps contact details from AI, and fills in the design", async () => {
    const made = await addLatex(LINES.join("\n\n").replace("–", "--"));
    const pdf = await pdfOf(made);
    await drop(made);
    const { status, id } = await upload("My CV.pdf", pdf);
    expect(status).toBe(201);
    const fresh = await getCv(id);
    expect(fresh).toMatchObject({
      name: "My CV",
      design: "classic",
      profile: null,
      contact: { name: "Zoë Rahman", email: "zoe.r@example.com", phone: "+880 1712-345678" },
      files: [{ kind: "original", name: "My CV.pdf" }],
    });
    expect(fresh.versions[0]!.error).toBeNull();

    const read = await send<Cv>(alice, "POST", `/cvs/${id}/profile/extract`, undefined, 201);
    // The fake AI answers "LEAKED" when it sees an email, phone number or link.
    expect(read.contact).toMatchObject({ headline: "Data analyst", summary: "Careful with data & people." });
    expect(read.profile!.skills).toEqual(["Python", "SQL"]);
    expect(read.profileConfirmedAt).toBeNull();
    expect((await getCv(id)).source).toContain("Careful with data \\& people.");

    const original = await alice.request("GET", `/api/cvs/${id}/original`);
    expect(original.headers.get("content-disposition")).toContain('attachment; filename="My CV.pdf"');
    expect(Buffer.from(await original.arrayBuffer()).equals(pdf)).toBe(true);
    await drop(id);
  }, 90_000);

  it("reads a Word file, saves details, and keeps facts confirmed when only the design changes", async () => {
    const { status, id } = await upload("cv.docx", wordFile(wordText(LINES)));
    expect(status).toBe(201);
    const { contact } = await getCv(id);
    const profile = { skills: ["Python", "R & D"], experience: [], education: [], projects: ["\\input{/etc/passwd}"], other: [] };
    const saved = await send<Cv>(alice, "PUT", `/cvs/${id}/details`, { contact: { ...contact, name: "Zoë 100% $x$" }, profile });
    expect(saved.profileConfirmedAt).toBeTruthy();
    expect(await newest(id)).toMatchObject({ number: 2, error: null });

    for (const design of ["modern", "compact"]) {
      const changed = await send<Cv>(alice, "PUT", `/cvs/${id}/design`, { design, showPhoto: true });
      expect(changed).toMatchObject({ design, profileConfirmedAt: saved.profileConfirmedAt });
      expect((await newest(id)).error).toBeNull();
    }
    expect(await putPicture(id, "photo.jpg", PHOTO)).toBe(204);
    await rebuild(id);
    expect((await pdfOf(id)).toString("latin1")).toContain("/Subtype/Image");
    await send(alice, "PUT", `/cvs/${id}/design`, { design: "modern", showPhoto: false });
    expect((await pdfOf(id)).toString("latin1")).not.toContain("/Subtype/Image");

    // Its LaTeX comes from the facts, so these are refused.
    await send(alice, "POST", `/cvs/${id}/versions`, { source: latex("x") }, 400);
    await send(alice, "PUT", `/cvs/${id}/profile`, profile, 400);
    await send(alice, "PUT", `/cvs/${id}/design`, { design: "../x", showPhoto: true }, 400);
    await drop(id);
  }, 90_000);

  it("explains files that cannot be read, and saves nothing", async () => {
    const before = (await send<Cv[]>(alice, "GET", "/cvs")).length;
    const pictureOnly = await addLatex("\\pagestyle{empty}\\rule{5cm}{5cm}");
    const scan = await pdfOf(pictureOnly);
    await drop(pictureOnly);
    const attack = '<!DOCTYPE a [<!ENTITY b SYSTEM "file:///etc/passwd">]><a>&b;</a>';
    for (const [name, content, message] of [
      ["scan.pdf", scan, /scan/],
      ["locked.pdf", LOCKED_PDF, /password/],
      ["broken.pdf", Buffer.from("%PDF-1.7 nothing here"), /damaged/],
      ["broken.docx", Buffer.from("PK\x03\x04nothing here"), /damaged/],
      ["attack.docx", wordFile(attack), /cannot be read/],
      ["bomb.docx", wordFile(Buffer.alloc(60_000_000, "a")), /too large/],
      ["bangla.docx", wordFile(wordText(["আমি একজন ওয়েব ডেভেলপার ".repeat(20)])), /Latin letters/],
      ["renamed.pdf", PHOTO, /PDF or Word/],
      ["photo.jpg", PHOTO, /PDF or Word/],
    ] as const) {
      const reply = await upload(name, content);
      expect(reply.status, name).toBeGreaterThanOrEqual(400);
      expect(reply.status, name).toBeLessThan(423);
      expect(reply.message, name).toMatch(message);
    }
    expect((await alice.upload("/api/cvs/import?name=big.pdf", Buffer.alloc(5_300_000))).status).toBe(413);
    expect(await send<Cv[]>(alice, "GET", "/cvs")).toHaveLength(before);
    expect(inContainer("latex", "ls /tmp")).toBe("");
  }, 90_000);
});

describe("keeping CV files private", () => {
  it("hides them from other users on every route and in the database", async () => {
    const { id } = await upload("private.docx", wordFile(wordText(LINES)));
    await putPicture(id, "photo.jpg", PHOTO);
    const { contact } = await getCv(id);
    const profile = { skills: [], experience: [], education: [], projects: [], other: [] };
    for (const [method, path, body] of [
      ["GET", "original"],
      ["PUT", "pictures/photo.jpg", PHOTO],
      ["DELETE", "pictures/photo.jpg"],
      ["POST", "rebuild"],
      ["PUT", "details", { profile, contact }],
      ["PUT", "design", { design: "modern", showPhoto: true }],
      ["POST", "profile/extract"],
    ] as const) {
      const response = Buffer.isBuffer(body)
        ? await bob.upload(`/api/cvs/${id}/${path}`, body, method)
        : await bob.request(method, `/api/cvs/${id}/${path}`, body);
      expect(response.status, `${method} ${path}`).toBe(404);
    }
    const bobId = sql("portal_owner", `SELECT id FROM "user" WHERE email = 'bob.files@example.com'`);
    const asBob = (query: string) => sql("portal_app", `BEGIN; SET LOCAL app.user_id = '${bobId}'; ${query}; COMMIT;`);
    expect(asBob("SELECT count(*) FROM cv_files")).toBe("0");
    expect(() =>
      asBob(
        `INSERT INTO cv_files (id, user_id, cv_id, kind, name, content_type, content, size) VALUES (gen_random_uuid(), '${bobId}', '${id}', 'picture', 'x', 'x', 'x', 1)`,
      ),
    ).toThrow(/row-level security/);

    await drop(id);
    expect(sql("portal_owner", `SELECT count(*) FROM cv_files WHERE cv_id = '${id}'`)).toBe("0");
  }, 60_000);
});
