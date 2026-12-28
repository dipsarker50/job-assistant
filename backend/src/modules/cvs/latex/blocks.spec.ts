import { describe, expect, it } from "vitest";
import { type Block, carryOver, findBlocks, lockedSections, makeCustomBlock } from "./blocks.js";
import { JAKE, MARKED, MODERN, PLAIN } from "./samples.js";

const textOf = (source: string, block: Block) => source.slice(block.start, block.end);
const labels = (source: string) => findBlocks(source).map((block) => block.label);

describe("findBlocks", () => {
  it("finds bullets and paragraphs in a Jake-style CV and skips facts", () => {
    expect(labels(JAKE)).toEqual([
      "Career Objective",
      "Experience: Research Assistant",
      "Experience: Product & Innovation Officer",
      "Projects: AgriMarket",
      "Skills",
    ]);
    const all = findBlocks(JAKE).map((block) => textOf(JAKE, block)).join("\n");
    for (const fact of ["Feb 2026", "Research Lab", "University", "CGPA", "SIREX", "@example", "555"]) {
      expect(all).not.toContain(fact);
    }
    expect(lockedSections(JAKE)).toEqual(["Education", "Publications"]);
  });

  it("uses AI_EDIT markers when present", () => {
    const blocks = findBlocks(MARKED);
    expect(blocks.filter((block) => block.origin === "marker").map((block) => block.label)).toEqual([
      "Career Objective",
      "Experience: Research Assistant",
    ]);
    expect(textOf(MARKED, blocks[0]!)).toBe("Motivated graduate with research experience.");
  });

  it("handles moderncv", () => {
    const blocks = findBlocks(MODERN);
    expect(blocks.map((block) => block.label)).toEqual(["Experience: Web Developer", "Skills"]);
    expect(textOf(MODERN, blocks[0]!)).toBe("Built online shops with PHP and JavaScript.");
  });

  it("handles plain article CVs and ignores commented-out text", () => {
    const blocks = findBlocks(PLAIN);
    expect(blocks.map((block) => block.label)).toEqual(["Summary", "Work: Acme Ltd"]);
    expect(blocks.every((block) => !textOf(PLAIN, block).includes("Hidden Job"))).toBe(true);
  });

  it("copes with text that is not a CV", () => {
    for (const text of ["", "hello", "\\begin{document}", "\\section{A}{{{", "\\begin{document}\\section{\\end{document}"]) {
      expect(findBlocks(text)).toEqual([]);
    }
  });

  it("stays fast on hostile input", () => {
    const wrap = (inside: string) => `\\begin{document}\\section{Skills}${inside}\\end{document}`;
    for (const piece of ["\\begin{a}", "\\aListStart ", "\\item ", "\\textbf{", "[", "\\subheading{a}", "\\cvitem{a}{b}", "\\\\"]) {
      const started = performance.now();
      findBlocks(wrap(piece.repeat(Math.floor(190_000 / piece.length))));
      expect(performance.now() - started, piece).toBeLessThan(1500);
    }
  });
});

describe("makeCustomBlock", () => {
  const select = (source: string, wanted: string, others: Block[] = []) => {
    const start = source.indexOf(wanted);
    expect(start).toBeGreaterThan(-1);
    return makeCustomBlock(source, { start, end: start + wanted.length }, others);
  };

  it("accepts ordinary text", () => {
    expect(select(JAKE, "Implementing deep learning models")).toMatchObject({ origin: "custom" });
  });

  it("refuses facts, contact details, broken LaTeX and the preamble", () => {
    expect(select(JAKE, "American International University")).toMatch(/locked/);
    expect(select(JAKE, "Alice Example")).toMatch(/contact details are locked/);
    expect(select(JAKE, "\\resumeSubheading{Research Assistant}{Feb 2026 -- Present}")).toMatch(/locked/);
    expect(select(JAKE, "\\resumeItem{Assisting in ongoing")).toMatch(/in half/);
    expect(select(JAKE, "\\documentclass[letterpaper,11pt]")).toMatch(/inside the document/);
    expect(select(JAKE, "Implementing deep learning models", findBlocks(JAKE))).toMatch(/already/);
  });
});

describe("carryOver", () => {
  it("keeps choices when the text around them changes", () => {
    const before = findBlocks(JAKE).map((block) => ({ ...block, editable: block.label !== "Skills" }));
    const edited = JAKE.replace("Motivated graduate", "Very motivated and curious graduate");
    const after = carryOver(JAKE, before, edited);
    expect(after.find((block) => block.label === "Skills")?.editable).toBe(false);
    expect(after.find((block) => block.label === "Career Objective")?.editable).toBe(true);
  });
});
