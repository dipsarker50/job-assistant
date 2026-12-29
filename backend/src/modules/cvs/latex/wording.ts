import type { Block } from "./blocks.js";
import { endOfGroup, hideComments, isBalanced, readArguments, toPlainText } from "./scan.js";

/**
 * One bullet or paragraph that may be reworded.
 *
 * AI never sees or writes LaTeX. Commands, links and formulas become numbered marks:
 *   \textbf{Tools:} C\#, SQL   is shown as   <1>Tools:</1> C#, SQL
 * An answer is refused unless it keeps every mark, and the original LaTeX is put back.
 */
export type Wording = {
  start: number;
  end: number;
  /** For example "Languages" in \cvitem{Languages}{Python, SQL}. */
  label: string;
  text: string;
  marks: string[];
};

type Range = { start: number; end: number };

const ITEM = /\\(item|resumeItem|resumeSubItem|cvitem|cvlistitem)(?![a-z])/gi;
const STRUCTURE = /\\(?:begin|end)(?![a-z])|\\\w*List(?:Start|End)(?![a-z])/i;
const FORMATTING = /^\\(?:text(?:it|bf|rm|sf|normal|up|md)|emph|small|footnotesize|normalsize)\s*(?=\{)/;
const MARK = /<(\d+)>[^<>]*<\/\1>|<(\d+)\/>/g;

export function findWording(source: string, block: Pick<Block, "start" | "end" | "kind">): Wording[] {
  const text = hideComments(source).slice(0, block.end);
  const ranges = block.kind === "list" ? findItems(text, block.start) : findParagraphs(text, block.start);
  return ranges.flatMap(({ label, ...range }) => {
    const { start, end } = unwrap(text, range);
    const latex = text.slice(start, end);
    if (STRUCTURE.test(latex) || !isBalanced(latex)) return [];
    const read = readWording(latex);
    if (!read || withoutMarks(read.text).replace(/[^\p{L}]/gu, "").length < 3) return [];
    return [{ start, end, label, ...read }];
  });
}

/** Turns an answer back into LaTeX. Returns null when it breaks the rules above. */
export function writeWording(answer: string, original: Pick<Wording, "text" | "marks">): string | null {
  const text = answer.replace(/[\s\p{Cc}]+/gu, " ").trim();
  if (/^<1[>/]/.test(original.text) && !/^<1[>/]/.test(text)) return null;
  const used = new Set<number>();
  const parts: string[] = [];
  let at = 0;
  for (const match of text.matchAll(MARK)) {
    const number = Number(match[1] ?? match[2]);
    const latex = original.marks[number - 1];
    if (latex === undefined || used.has(number)) return null;
    used.add(number);
    parts.push(text.slice(at, match.index), latex);
    at = match.index + match[0].length;
  }
  parts.push(text.slice(at));
  if (used.size !== original.marks.length) return null;
  const plain = parts.filter((_, index) => index % 2 === 0);
  if (plain.some((part) => /<\/?\d+\/?>/.test(part) || !isPrintable(part))) return null;
  return parts.map((part, index) => (index % 2 === 0 ? escapeText(part) : part)).join("");
}

/** The words a reader sees, without marks. */
export const withoutMarks = (text: string) =>
  text.replace(/<\d+\/>/g, " ").replace(/<\/?\d+>/g, "").replace(/\s+/g, " ").trim();

const SPECIAL: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "~": "\\textasciitilde{}",
  "^": "\\textasciicircum{}",
  "<": "\\textless{}",
  ">": "\\textgreater{}",
  // A bracket right after \item or \\ would be read as an option.
  "[": "{[}",
  "—": "---",
  "–": "--",
  "“": "``",
  "”": "''",
  "‘": "`",
  "’": "'",
  "…": "\\ldots{}",
  "•": "\\textbullet{}",
  "\u00a0": " ",
  "\u2011": "-",
};

/** Makes plain text safe inside LaTeX. One pass, so nothing is escaped twice. */
export function escapeText(text: string): string {
  return text.replace(/[\\~^<>[—–“”‘’…•\u00a0\u2011]|[&%$#_{}]/g, (sign) => SPECIAL[sign] ?? `\\${sign}`);
}

/** False when the PDF font has no shape for a character, which would print as a gap. */
export const isPrintable = (text: string) => /^[\n\x20-\x7e\u00a0-\u024f—–‑“”‘’…•€™]*$/u.test(text);

function findItems(text: string, from: number): (Range & { label: string })[] {
  const items = [...text.slice(from).matchAll(ITEM)].map((match) => ({
    at: from + match.index,
    after: from + match.index + match[0].length,
    isPlain: match[1] === "item",
  }));
  return items.flatMap(({ after, isPlain }, index) => {
    if (!isPlain) {
      const parts = readArguments(text, after);
      const last = parts.pop();
      const label = parts.map((part) => toPlainText(part.text)).join(", ");
      return last ? [{ start: last.start, end: last.end, label }] : [];
    }
    const start = after + text.slice(after).match(/^\s*(?:\[[^\]]*\])?/)![0].length;
    const next = items[index + 1]?.at ?? text.length;
    const structure = text.slice(start, next).search(STRUCTURE);
    return [{ start, end: structure < 0 ? next : start + structure, label: "" }];
  });
}

function findParagraphs(text: string, from: number): (Range & { label: string })[] {
  const found: (Range & { label: string })[] = [];
  let start = from;
  for (const gap of text.slice(from).matchAll(/\n[ \t]*\n\s*|$/g)) {
    found.push({ start, end: from + gap.index, label: "" });
    start = from + gap.index + gap[0].length;
  }
  return found;
}

/** Steps inside brackets or formatting that surround the whole text. */
function unwrap(text: string, { start, end }: Range): Range {
  for (;;) {
    while (start < end && /\s/.test(text[start]!)) start++;
    while (end > start && /\s/.test(text[end - 1]!)) end--;
    const open = start + (text.slice(start, end).match(FORMATTING)?.[0].length ?? 0);
    if (text[open] !== "{" || endOfGroup(text, open) !== end) return { start, end };
    start = open + 1;
    end--;
  }
}

function readWording(latex: string): { text: string; marks: string[] } | null {
  if (/\\verb(?![a-z])/i.test(latex)) return null;
  const marks: string[] = [];
  let text = "";
  let at = 0;
  const mark = (end: number, shown: string) => {
    marks.push(latex.slice(at, end));
    const visible = toPlainText(shown).replace(/[<>]/g, "");
    text += visible ? `<${marks.length}>${visible}</${marks.length}>` : `<${marks.length}/>`;
    at = end;
  };

  while (at < latex.length) {
    const rest = latex.slice(at, at + 200);
    const simple = /^(?:\\([&%$#_{}])|(\\[ ,\n]|~)|(---)|(--)|(``)|('')|\\-)/.exec(rest);
    if (simple) {
      const [all, sign, space, long, short, open, close] = simple;
      text += sign ?? (space ? " " : long ? "—" : short ? "–" : open ? "“" : close ? "”" : "");
      at += all.length;
    } else if (rest[0] === "\\") {
      const name = /^\\[a-zA-Z@]+\*?/.exec(rest)?.[0];
      if (name) {
        const last = readArguments(latex, at + name.length).at(-1);
        // Without arguments, LaTeX also swallows the space that follows.
        if (last) mark(last.end + 1, last.text);
        else mark(at + name.length + latex.slice(at + name.length).match(/^\s*/)![0].length, "");
      } else {
        // A line break such as \\[2pt], or an accent such as \'e or \"{o}.
        const other = /^\\(?:\\\*?(?:\[[^\]]*\])?|[^a-zA-Z\s](?:\{([^{}]*)\}|([a-zA-Z]))?)/.exec(rest);
        if (!other) return null;
        mark(at + other[0].length, other[1] ?? other[2] ?? "");
      }
    } else if (rest[0] === "$") {
      const formula = /^\$(?:\\[\s\S]|[^\\$])+\$/.exec(latex.slice(at))?.[0];
      if (!formula) return null;
      mark(at + formula.length, formula.slice(1, -1));
    } else if (rest[0] === "{") {
      const end = endOfGroup(latex, at);
      if (end < 0) return null;
      mark(end, latex.slice(at + 1, end - 1));
    } else if (rest[0] === "}") {
      return null;
    } else {
      text += latex[at++];
    }
  }
  return { text: text.replace(/\s+/g, " ").trim(), marks };
}
