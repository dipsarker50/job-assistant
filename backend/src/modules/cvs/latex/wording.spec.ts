import { describe, expect, it } from "vitest";
import { findBlocks } from "./blocks.js";
import { JAKE, MARKED, MODERN, PLAIN } from "./samples.js";
import { escapeText, findWording, withoutMarks, writeWording } from "./wording.js";

const RAW = String.raw;
const wordingOf = (source: string) => findBlocks(source).flatMap((block) => findWording(source, block));
const read = (latex: string) => findWording(latex, { start: 0, end: latex.length, kind: "text" })[0];

describe("finding wording", () => {
  it("shows bullets without LaTeX and hides fixed parts behind marks", () => {
    expect(wordingOf(JAKE).map((wording) => wording.text)).toEqual([
      "Motivated graduate with research experience.",
      "Assisting in ongoing research in computer vision",
      "Implementing deep learning models",
      "Led development using Next.js, raising use by 20%",
      "Full-stack marketplace for farmers. <1>[Demo]</1>",
      "<1>Programming:</1> C#, Python, SQL",
      "<1>Research:</1> Machine Learning, CNNs",
    ]);
    expect(wordingOf(MARKED)).toHaveLength(2);
  });

  it("reads moderncv entries and skips commented-out text", () => {
    expect(wordingOf(MODERN).map(({ label, text }) => [label, text])).toEqual([
      ["", "Built online shops with PHP and JavaScript."],
      ["Languages", "Python, SQL, JavaScript"],
      ["Tools", "Docker, Git"],
    ]);
    expect(wordingOf(PLAIN).some((wording) => wording.text.includes("commented"))).toBe(false);
  });

  it("steps inside brackets around a whole paragraph", () => {
    expect(read(RAW`{\small{Hello big world}}`)?.text).toBe("Hello big world");
  });

  it("puts unchanged text back exactly as it was", () => {
    for (const source of [JAKE, MARKED, MODERN, PLAIN]) {
      for (const wording of wordingOf(source)) {
        expect(writeWording(wording.text, wording)).toBe(source.slice(wording.start, wording.end));
      }
    }
    const tricky = RAW`Cut cost by 5\% in \emph{two} years, $x^2$, caf\'e \& more --- a \LaTeX fan\\next`;
    expect(writeWording(read(tricky)!.text, read(tricky)!)).toBe(tricky);
  });
});

describe("writing wording", () => {
  const skills = read(RAW`\textbf{Tools:} C\#, SQL`)!;

  it("puts the original LaTeX back at each mark", () => {
    expect(writeWording("<1>Changed!</1> SQL, C#", skills)).toBe(RAW`\textbf{Tools:} SQL, C\#`);
  });

  it.each(["SQL, C#", "<1>a</1> <1>a</1> x", "<1>a</1> <2>b</2>", "SQL <1>Tools:</1>", "<1>Tools:</1> x </1>"])(
    "refuses broken marks: %s",
    (answer) => expect(writeWording(answer, skills)).toBeNull(),
  );

  it("refuses characters the PDF cannot show", () => {
    expect(writeWording("<1>Tools:</1> 工具", skills)).toBeNull();
  });

  it("turns commands from AI into harmless text", () => {
    const plain = { text: "x", marks: [] };
    expect(writeWording(RAW`\input{/etc/passwd} 100% ~ ^ <b> [x]` + "\n\n$a$", plain)).toBe(
      RAW`\textbackslash{}input\{/etc/passwd\} 100\% \textasciitilde{} \textasciicircum{} \textless{}b\textgreater{} {[}x] \$a\$`,
    );
    expect(escapeText(RAW`\{`)).toBe(RAW`\textbackslash{}\{`);
  });

  it("removes marks for reading", () => {
    expect(withoutMarks("<1>Tools:</1> SQL<2/>and C#")).toBe("Tools: SQL and C#");
  });
});
