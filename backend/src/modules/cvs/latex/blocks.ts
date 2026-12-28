import {
  endOfGroup,
  hideComments,
  isBalanced,
  readArguments,
  toPlainText,
} from "./scan.js";

/** One part of a CV that can be tailored, as a range of characters. */
export type Block = {
  id: string;
  label: string;
  kind: "text" | "list";
  origin: "marker" | "detected" | "custom";
  start: number;
  end: number;
  /** Whether the user allows changes here. */
  editable: boolean;
};

type Section = { title: string; start: number; end: number; locked: boolean };
type Range = { start: number; end: number };

const HEADING = /\\(?:section|cvsection|resumeSection|sectiontitle|ressection)\*?\s*(?:\[[^\]]*\]\s*)?(?=\{)/gi;
/** Sections made of facts. AI may never rewrite these. */
const LOCKED_TITLE =
  /educat|academic|qualif|publicat|paper|patent|referenc|referee|award|honou?r|achievement|certif|contact|personal/i;
/** Commands that hold job titles, employers and dates. */
const FACT_COMMAND = /\\[a-z]*(?:heading|entry|event|position|employer)[a-z]*\b/i;
const CONTACT_DETAIL = /mailto:|tel:|[\w.+-]+@[\w-]+\.\w/i;
const LIST =
  /\\begin\s*\{(\w+)\*?\}(?:\s*\[[^\]]*\])?((?:(?!\\begin\b|\\end\b)[\s\S])*)\\end\s*\{\1\*?\}|\\(\w+?)ListStart\b((?:(?!ListStart\b|\\begin\b)[\s\S])*?)\\\w+?ListEnd\b/g;
const ITEM = /\\(?:item(?![a-z])|resumeItem|resumeSubItem|cvitem|cvlistitem)(?![a-z])/i;

export function findBlocks(source: string): Block[] {
  const text = hideComments(source);
  const body = findBody(text);
  if (!body) return [];
  const sections = findSections(text, body);
  const blocks: Omit<Block, "id">[] = [];

  for (const range of findMarkers(source, body)) {
    const section = sectionAt(sections, range.start);
    blocks.push({
      label: describe(text, section, range.start) ?? tidyMarkerName(range.name),
      kind: ITEM.test(text.slice(range.start, range.end)) ? "list" : "text",
      origin: "marker",
      start: range.start,
      end: range.end,
      editable: true,
    });
  }

  for (const section of sections) {
    if (section.locked) continue;
    for (const range of findInSection(text, section)) {
      if (blocks.some((block) => overlaps(block, range))) continue;
      blocks.push({
        label: describe(text, section, range.start)!,
        kind: range.kind,
        origin: "detected",
        start: range.start,
        end: range.end,
        editable: true,
      });
    }
  }

  return giveIds(blocks.sort((a, b) => a.start - b.start));
}

export function lockedSections(source: string): string[] {
  const text = hideComments(source);
  const body = findBody(text);
  if (!body) return [];
  return findSections(text, body)
    .filter((section) => section.locked)
    .map((section) => section.title);
}

/** Checks a part selected by hand. Returns a block, or the reason it is refused. */
export function makeCustomBlock(source: string, range: Range, others: Block[]): Block | string {
  const text = hideComments(source);
  const body = findBody(text);
  const { start, end } = trim(text, range);
  if (!body || start < body.start || end > body.end) return "Select text inside the document";
  if (end - start < 10) return "Select a longer piece of text";
  const selected = text.slice(start, end);
  const sections = findSections(text, body);
  const section = sectionAt(sections, start);
  if (sections.length > 0 && !section) return "Your name and contact details are locked";
  if (sections.some((item) => item.locked && overlaps(item, { start, end }))) {
    return "This section contains facts that are locked";
  }
  if (CONTACT_DETAIL.test(selected)) return "Contact details are locked";
  if (FACT_COMMAND.test(selected) || new RegExp(HEADING.source, "i").test(selected)) {
    return "Job titles, employers, dates and headings are locked. Select only the text below them";
  }
  if (!isBalanced(selected)) return "The selection cuts a LaTeX command in half";
  if (others.some((block) => overlaps(block, { start, end }))) {
    return "Part of this is already in the list";
  }
  const words = toPlainText(selected).split(" ").slice(0, 6).join(" ");
  return {
    id: `custom-${start}-${end}`,
    label: `${section?.title ?? "Selection"}: "${words}…"`,
    kind: ITEM.test(selected) ? "list" : "text",
    origin: "custom",
    start,
    end,
    editable: true,
  };
}

/** Finds the blocks of a new version, keeping the user's earlier choices. */
export function carryOver(oldSource: string, oldBlocks: Block[], newSource: string): Block[] {
  const blocks = findBlocks(newSource).map((block) => ({
    ...block,
    editable: oldBlocks.find((old) => old.id === block.id)?.editable ?? block.editable,
  }));
  for (const old of oldBlocks.filter((block) => block.origin === "custom")) {
    const wanted = oldSource.slice(old.start, old.end);
    const start = newSource.indexOf(wanted);
    if (start < 0 || newSource.indexOf(wanted, start + 1) >= 0) continue;
    const moved = makeCustomBlock(newSource, { start, end: start + wanted.length }, blocks);
    if (typeof moved !== "string") blocks.push({ ...moved, editable: old.editable });
  }
  return blocks.sort((a, b) => a.start - b.start);
}

function findBody(text: string): Range | null {
  const begin = /\\begin\s*\{document\}/.exec(text);
  if (!begin) return null;
  const start = begin.index + begin[0].length;
  const end = text.indexOf("\\end{document}", start);
  return end < 0 ? null : { start, end };
}

function findSections(text: string, body: Range): Section[] {
  const headings: { title: string; at: number; after: number }[] = [];
  for (const match of text.slice(body.start, body.end).matchAll(HEADING)) {
    const at = body.start + match.index;
    const open = at + match[0].length;
    const after = endOfGroup(text, open);
    if (after > 0) headings.push({ title: toPlainText(text.slice(open + 1, after - 1)), at, after });
  }
  return headings.map(({ title, after }, index) => ({
    title: title || "Section",
    start: after,
    end: headings[index + 1]?.at ?? body.end,
    locked: LOCKED_TITLE.test(title),
  }));
}

function findMarkers(source: string, body: Range): (Range & { name: string })[] {
  const marker = /%[ \t]*AI_EDIT_START:(\w+)[^\n]*\n([\s\S]*?)[ \t]*%[ \t]*AI_EDIT_END:\1\b/g;
  const found: (Range & { name: string })[] = [];
  for (const match of source.matchAll(marker)) {
    const start = source.indexOf("\n", match.index) + 1;
    const range = trim(source, { start, end: start + match[2]!.length });
    if (range.start >= body.start && range.end <= body.end && range.end > range.start) {
      found.push({ ...range, name: match[1]! });
    }
  }
  return found;
}

function findInSection(text: string, section: Section): (Range & { kind: Block["kind"] })[] {
  const content = text.slice(section.start, section.end);
  const found: (Range & { kind: Block["kind"] })[] = [];
  const add = (start: number, end: number, kind: Block["kind"]) => {
    const range = trim(text, { start: section.start + start, end: section.start + end });
    const value = text.slice(range.start, range.end);
    if (toPlainText(value).length < 15 || !isBalanced(value)) return;
    if (FACT_COMMAND.test(value) || CONTACT_DETAIL.test(value)) return;
    if (!found.some((other) => overlaps(other, range))) found.push({ ...range, kind });
  };

  // Bullet lists, innermost first, so job titles above them stay out.
  for (const match of content.matchAll(LIST)) {
    const inside = match[2] ?? match[4] ?? "";
    const firstItem = inside.search(ITEM);
    if (firstItem < 0) continue;
    const insideStart = match.index + match[0].indexOf(inside);
    add(insideStart + firstItem, insideStart + inside.length, "list");
  }

  // moderncv: the last part of \cventry is the description.
  for (const match of content.matchAll(/\\cventry(?![a-z])/g)) {
    const description = readArguments(content, match.index + match[0].length, 6)[5];
    if (description) add(description.start, description.end, "text");
  }
  // moderncv: neighbouring \cvitem lines.
  for (const run of commandRuns(content, /\\(?:cvitem|cvlistitem|cvdoubleitem)(?![a-z])/g)) {
    add(run.start, run.end, "list");
  }

  // A section that is just a paragraph, such as an objective.
  if (found.length === 0 && !/\\begin\b|ListStart\b/.test(content)) add(0, content.length, "text");
  return found;
}

/** Groups commands that directly follow each other. */
function commandRuns(text: string, command: RegExp): Range[] {
  const runs: Range[] = [];
  for (const match of text.matchAll(command)) {
    const last = readArguments(text, match.index + match[0].length).at(-1);
    if (!last) continue;
    const previous = runs.at(-1);
    if (previous && text.slice(previous.end, match.index).trim() === "") previous.end = last.end + 1;
    else runs.push({ start: match.index, end: last.end + 1 });
  }
  return runs;
}

/** For example "Experience: Research Assistant". */
function describe(text: string, section: Section | undefined, at: number): string | null {
  if (!section) return null;
  const before = text.slice(section.start, at);
  const headings = [...before.matchAll(new RegExp(FACT_COMMAND.source, "gi"))]
    // Skips list wrappers such as \resumeSubHeadingListStart, which take no arguments.
    .map((match) => readArguments(before, match.index + match[0].length, 3))
    .filter((parts) => parts.length > 0);
  const nearest = headings.at(-1);
  // moderncv puts the dates first, so take the first part that is not a date.
  const name = nearest?.map((part) => toPlainText(part.text)).find((part) => /[a-z]{3}/i.test(part) && !/^\S*\s?\d{4}/.test(part));
  const bold = [...before.matchAll(/\\textbf\s*(?=\{)/g)].at(-1);
  const boldName = bold && readArguments(before, bold.index + bold[0].length, 1)[0]?.text;
  const detail = name ?? (boldName ? toPlainText(boldName) : null);
  return detail ? `${section.title}: ${detail.slice(0, 80)}` : section.title;
}

function giveIds(blocks: Omit<Block, "id">[]): Block[] {
  const used = new Map<string, number>();
  return blocks.map((block) => {
    const slug = block.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "block";
    const count = (used.get(slug) ?? 0) + 1;
    used.set(slug, count);
    return { id: count === 1 ? slug : `${slug}-${count}`, ...block };
  });
}

function trim(text: string, { start, end }: Range): Range {
  while (start < end && /\s/.test(text[start]!)) start++;
  while (end > start && /\s/.test(text[end - 1]!)) end--;
  return { start, end };
}

const sectionAt = (sections: Section[], at: number) =>
  sections.find((section) => at >= section.start && at < section.end);
const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;
const tidyMarkerName = (name: string) =>
  name.toLowerCase().replaceAll("_", " ").replace(/^./, (first) => first.toUpperCase());
