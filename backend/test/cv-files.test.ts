import { beforeAll, describe, expect, it } from "vitest";
import { LOCKED_PDF, PHOTO, PNG, wordFile, wordText } from "./files.js";
import { inContainer, send, signUp, sql, type Visitor } from "./helpers.js";

type Cv = {
  id: string;
  name: string;
  kind: string;
  file: string | null;
  source: string;
  photos: { path: string; saved: boolean }[];
  profile: { skills: string[]; other: string[] } | null;
  profileConfirmedAt: string | null;
  versions: { id: string; number: number; error: string | null }[];
};

const PROFILE = { skills: ["Python"], experience: [], education: [], projects: [], other: [] };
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
const putPhoto = async (id: string, number: number | string, content: Buffer) =>
  (await alice.upload(`/api/cvs/${id}/photos/${number}`, content, "PUT")).status;
async function pdfOf(id: string): Promise<Buffer> {
  const response = await alice.request("GET", `/api/cvs/${id}/versions/${(await newest(id)).id}/pdf`);
  return Buffer.from(await response.arrayBuffer());
}
async function upload(name: string, content: Buffer) {
  const response = await alice.upload(`/api/cvs/import?name=${encodeURIComponent(name)}`, content);
  const reply = (await response.json()) as { id: string; message: string };
  return { status: response.status, ...reply };
}

describe("photos in LaTeX CVs", () => {
  it("writes the path of an uploaded photo into the code and keeps the rest", async () => {
    const code = "Hi \\includegraphics[width=2cm]{C:/Users/me/my photo.jpg} and \\includegraphics[width=1cm]{images/logo}";
    const found = await send<{ path: string }[]>(alice, "POST", "/cvs/photos", { source: latex(code) });
    expect(found).toEqual([{ path: "C:/Users/me/my photo.jpg" }, { path: "images/logo" }]);

    const id = await addLatex(code);
    expect((await newest(id)).error).toMatch(/me\/my photo\.jpg is missing/);
    expect(await putPhoto(id, 1, PHOTO)).toBe(200);
    expect((await getCv(id)).photos).toEqual([{ path: "photo-1.jpg", saved: true }, { path: "images/logo", saved: false }]);
    expect(await putPhoto(id, 2, PNG)).toBe(200);
    const ready = await getCv(id);
    expect(ready.source).toBe(
      latex("Hi \\includegraphics[width=2cm]{photo-1.jpg} and \\includegraphics[width=1cm]{photo-2.png}"),
    );
    // The first version never had a PDF, so it was repaired.
    expect(ready.versions).toMatchObject([{ number: 1, error: null }]);
    expect((await pdfOf(id)).toString("latin1").split("/Subtype/Image")).toHaveLength(3);

    // Another photo makes a new version. The facts did not change.
    await send(alice, "PUT", `/cvs/${id}/profile`, PROFILE);
    expect(await putPhoto(id, 1, PNG)).toBe(200);
    const replaced = await getCv(id);
    expect(replaced.source).toContain("{photo-1.png}");
    expect(replaced.versions[0]).toMatchObject({ number: 2, error: null });
    expect(replaced.profileConfirmedAt).toBeTruthy();
    await drop(id);
  }, 60_000);

  it("refuses files that are not photos, large files, unknown places and a sixth photo", async () => {
    const id = await addLatex([1, 2, 3, 4, 5, 6].map((n) => `\\includegraphics{${n}}`).join(" "));
    expect(await putPhoto(id, 1, Buffer.from("<svg/>"))).toBe(400);
    expect(await putPhoto(id, 1, Buffer.concat([PHOTO, Buffer.alloc(1_000_001)]))).toBe(400);
    for (const number of [0, 7, 99, "x", "1.5"]) expect(await putPhoto(id, number, PHOTO), `${number}`).toBe(400);
    for (const number of [1, 2, 3, 4, 5]) expect(await putPhoto(id, number, PNG)).toBe(200);
    expect(await putPhoto(id, 6, PNG)).toBe(400);
    // Replacing one is still possible.
    expect(await putPhoto(id, 1, PHOTO)).toBe(200);
    await drop(id);
  }, 60_000);
});

describe("CVs from a PDF or Word file", () => {
  it("reads a PDF, keeps contact details from AI, and never changes the file", async () => {
    const made = await addLatex(LINES.join("\n\n").replace("–", "--"));
    const pdf = await pdfOf(made);
    await drop(made);
    const { status, id } = await upload("My CV.pdf", pdf);
    expect(status).toBe(201);
    expect(await getCv(id)).toMatchObject({ name: "My CV", kind: "file", file: "My CV.pdf", profile: null, versions: [], photos: [] });

    const read = await send<Cv>(alice, "POST", `/cvs/${id}/profile/extract`, undefined, 201);
    // The fake AI answers "LEAKED" when it sees an email, phone number or link.
    expect(read.profile!.other).not.toContain("LEAKED");
    expect(read.profile!.skills).toEqual(["Python", "SQL"]);
    expect(read.profileConfirmedAt).toBeNull();
    await send(alice, "PUT", `/cvs/${id}/profile`, { ...PROFILE, skills: ["Changed"] });

    const original = await alice.request("GET", `/api/cvs/${id}/original`);
    expect(original.headers.get("content-disposition")).toContain('inline; filename="My CV.pdf"');
    expect(original.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(Buffer.from(await original.arrayBuffer()).equals(pdf)).toBe(true);
    await drop(id);
  }, 90_000);

  it("reads a Word file, only offers it as a download, and refuses to edit it", async () => {
    const word = wordFile(wordText(LINES));
    const { status, id } = await upload("cv.docx", word);
    expect(status).toBe(201);
    const original = await alice.request("GET", `/api/cvs/${id}/original`);
    expect(original.headers.get("content-disposition")).toContain("attachment");
    expect(Buffer.from(await original.arrayBuffer()).equals(word)).toBe(true);

    expect(await send<Cv>(alice, "PUT", `/cvs/${id}/profile`, PROFILE)).toMatchObject({ profile: PROFILE });
    await send(alice, "POST", `/cvs/${id}/versions`, { source: latex("x") }, 422);
    await send(alice, "PUT", `/cvs/${id}/blocks`, { editable: [] }, 422);
    expect(await putPhoto(id, 1, PHOTO)).toBe(422);
    expect((await send<Cv[]>(alice, "GET", "/cvs")).find((cv) => cv.id === id)).toMatchObject({ kind: "file", file: "cv.docx" });
    await drop(id);
  }, 60_000);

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
    const code = await addLatex("Hi \\includegraphics{me}");
    for (const [cv, method, path, body] of [
      [id, "GET", "original"],
      [id, "POST", "profile/extract"],
      [id, "PUT", "profile", PROFILE],
      [code, "PUT", "photos/1", PHOTO],
    ] as const) {
      const response = Buffer.isBuffer(body)
        ? await bob.upload(`/api/cvs/${cv}/${path}`, body, method)
        : await bob.request(method, `/api/cvs/${cv}/${path}`, body);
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

    await drop(code);
    await drop(id);
    expect(sql("portal_owner", `SELECT count(*) FROM cv_files WHERE cv_id = '${id}'`)).toBe("0");
  }, 60_000);
});
