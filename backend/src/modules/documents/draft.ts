import type { Block } from "../cvs/latex/blocks.js";

/** What the user asked for when starting a CV or letter. */
export type CvRequest = { mode: "manual" | "auto"; blocks: Block[] };
export type LetterRequest = { name: string };

export type Change = { start: number; end: number; before: string; after: string; latex: string };
export type Part = {
  id: string;
  label: string;
  /** Why AI changed it. */
  reason: string;
  /** Words that the user's facts do not mention. */
  warnings: string[];
  accepted: boolean;
  changes: Change[];
};
export type CvDraft = {
  parts: Part[];
  /** Labels of parts that keep their original text. */
  unchanged: string[];
};
export type LetterDraft = { text: string; warnings: string[] };

/** Replaces only the accepted pieces. Every other character stays as it was. */
export function applyChanges(source: string, parts: Part[]): string {
  return parts
    .filter((part) => part.accepted)
    .flatMap((part) => part.changes)
    .sort((a, b) => b.start - a.start)
    .reduce((text, change) => text.slice(0, change.start) + change.latex + text.slice(change.end), source);
}
