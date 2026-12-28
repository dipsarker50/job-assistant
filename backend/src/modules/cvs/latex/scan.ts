/** Small helpers for reading LaTeX without changing any character positions. */

/** Replaces comments with spaces, so text positions stay the same. */
export function hideComments(source: string): string {
  return source.replace(/(^|[^\\])((?:\\\\)*)%[^\n]*/g, (match, before: string, slashes: string) =>
    (before + slashes).padEnd(match.length, " "),
  );
}

/** Position just after the bracket that closes the one at `open`, or -1. */
export function endOfGroup(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i + 1;
  }
  return -1;
}

export type Argument = { start: number; end: number; text: string };

/** Reads up to `limit` {...} arguments that follow `position`, skipping [...] options. */
export function readArguments(text: string, position: number, limit = 9): Argument[] {
  const found: Argument[] = [];
  let at = position;
  while (found.length < limit) {
    at += text.slice(at).match(/^\s*(?:\[[^\]]*\]\s*)*/)![0].length;
    if (text[at] !== "{") break;
    const end = endOfGroup(text, at);
    if (end < 0) break;
    found.push({ start: at + 1, end: end - 1, text: text.slice(at + 1, end - 1) });
    at = end;
  }
  return found;
}

/** Readable text without LaTeX commands. */
export function toPlainText(latex: string): string {
  return hideComments(latex)
    .replace(/\\(?:href|url)\s*\{[^{}]*\}/g, " ")
    .replace(/\\(?:begin|end|vspace|hspace)\*?\s*\{[^{}]*\}/g, " ")
    .replace(/\\([&%$#_{}])/g, "$1")
    .replace(/\\\\/g, " ")
    .replace(/\\[a-zA-Z@]+\*?/g, " ")
    .replace(/[{}~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when brackets and \begin/\end pairs are complete within the text. */
export function isBalanced(text: string): boolean {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth < 0) return false;
  }
  const open: string[] = [];
  for (const [, kind, name] of text.matchAll(/\\(begin|end)\s*\{([^}]*)\}/g)) {
    if (kind === "begin") open.push(name!);
    else if (open.pop() !== name) return false;
  }
  return depth === 0 && open.length === 0;
}
