import { describe, expect, it } from "vitest";
import { findBlocks } from "../cvs/latex/blocks.js";
import { JAKE } from "../cvs/latex/samples.js";
import { toPlainText } from "../cvs/latex/scan.js";
import { findWording } from "../cvs/latex/wording.js";
import { applyChanges } from "./draft.js";
import { readFileType } from "../../common/file-type.js";
import { letterToLatex } from "./letter.js";
import { checkPart } from "./writing.service.js";

const pieces = findBlocks(JAKE).map((block) => ({ ...block, wording: findWording(JAKE, block) }));
const skills = pieces.at(-1)!;
const known = toPlainText(JAKE);
const check = (items: string[], piece = skills) =>
  checkPart(piece, { id: piece.id, reason: "Fits", items }, known, new Set(["docker"]));
const good = ["<1>Programming:</1> SQL, Python, C#", "<1>Research:</1> CNNs, Machine Learning"];

describe("checking an answer", () => {
  it("changes only the allowed text", () => {
    const { part, problem } = check(good);
    expect(problem).toBeNull();
    expect(part).toMatchObject({ accepted: true, warnings: [] });
    const result = applyChanges(JAKE, [part!]);
    expect(result).toBe(
      JAKE.replace("C\\#, Python, SQL", "SQL, Python, C\\#").replace("Machine Learning, CNNs", "CNNs, Machine Learning"),
    );
    expect(applyChanges(JAKE, [{ ...part!, accepted: false }])).toBe(JAKE);
  });

  it("does not tick text with unsupported claims", () => {
    const { part, problem } = check([good[0]!.replace("SQL", "SQL, Docker"), good[1]!]);
    expect(part).toMatchObject({ accepted: false, warnings: ["Docker"] });
    expect(problem).toContain("Docker");
  });

  it.each([
    ["a missing item", [good[0]!]],
    ["a lost mark", ["SQL, Python", good[1]!]],
    ["an empty item", ["", good[1]!]],
    ["a much longer item", [`${good[0]} ${"Python ".repeat(60)}`, good[1]!]],
  ])("refuses %s", (_, items) => expect(check(items).part).toBeNull());
});

describe("letters and files", () => {
  it("cannot run commands from a letter", () => {
    const latex = letterToLatex("Dear \\input{x},\n[y]\n\n50% & more");
    expect(latex).toContain("Dear \\textbackslash{}input\\{x\\},\\\\{}\n{[}y]\n\n50\\% \\& more");
  });

  it("checks that a file is what its name says", () => {
    expect(readFileType("a.PDF", Buffer.from("%PDF-1.7"))).toBe("application/pdf");
    expect(readFileType("a.pdf", Buffer.from("<html><script>"))).toBeNull();
    expect(readFileType("a.html", Buffer.from("%PDF-1.7"))).toBeNull();
  });
});
