import { z } from "zod";
import { DESIGNS } from "../designs/styles.js";
import { isPrintable } from "../latex/wording.js";

const name = z.string("Enter a name").trim().min(1, "Enter a name").max(100, "This name is too long");

const source = z
  .string("Add your LaTeX code")
  .max(200_000, "This CV is too large (200 KB at most)")
  .transform((text) => text.replace(/\r\n?/g, "\n").replaceAll("\0", ""))
  .refine((text) => text.includes("\\begin{document}"), "This is not a complete LaTeX document");

export const createCvSchema = z.object({ name, source });
export type CreateCvDto = z.infer<typeof createCvSchema>;

export const updateCvSchema = z
  .object({ name, tailorMode: z.enum(["manual", "auto"]), isDefault: z.literal(true) })
  .partial();
export type UpdateCvDto = z.infer<typeof updateCvSchema>;

export const saveVersionSchema = z.object({ source });
export type SaveVersionDto = z.infer<typeof saveVersionSchema>;

const position = z.int().min(0).max(200_000);
export const saveBlocksSchema = z.object({
  /** Ids of the parts that may change. */
  editable: z.array(z.string().max(200)).max(200),
  /** Parts selected by hand in the editor, to add. */
  add: z.array(z.object({ start: position, end: position })).max(20).default([]),
  /** Ids of hand-selected parts to remove. */
  remove: z.array(z.string().max(200)).max(200).default([]),
});
export type SaveBlocksDto = z.infer<typeof saveBlocksSchema>;

const line = z.string().trim().max(500);
const lines = z.array(line).max(100).transform((items) => items.filter(Boolean));
export const profileSchema = z.object({
  skills: lines,
  experience: z
    .array(z.object({ title: line, organization: line, period: line, facts: lines }))
    .max(30),
  education: lines,
  projects: lines,
  other: lines,
});
export type Profile = z.infer<typeof profileSchema>;

const webLink = z
  .string()
  .trim()
  .max(300)
  .transform((text) => (/^https?:\/\//i.test(text) || !text ? text : `https://${text}`))
  .refine((text) => !text || URL.canParse(text), "Check your links");

/** The top of a CV that is made with one of our designs. AI never sees the ways to reach a person. */
export const contactSchema = z.object({
  name: z.string().trim().max(100),
  headline: z.string().trim().max(150),
  email: z.string().trim().max(254),
  phone: z.string().trim().max(50),
  place: z.string().trim().max(150),
  links: z.array(webLink).max(6).transform((items) => items.filter(Boolean)),
  summary: z.string().trim().max(1_500),
});
export type Contact = z.infer<typeof contactSchema>;

const printable = "Use Latin letters only. The PDF fonts cannot show some of these characters";
const allPrintable = (value: unknown): boolean =>
  typeof value === "string" ? isPrintable(value) : Object.values(value as object).every(allPrintable);
export const saveDetailsSchema = z.object({ profile: profileSchema, contact: contactSchema }).refine(allPrintable, printable);
export type SaveDetailsDto = z.infer<typeof saveDetailsSchema>;

export const saveDesignSchema = z.object({ design: z.enum(DESIGNS, "Unknown design"), showPhoto: z.boolean() });
export type SaveDesignDto = z.infer<typeof saveDesignSchema>;

export const importTextSchema = z.object({
  name,
  text: z.string("Paste your CV").max(60_000, "This text is too long"),
});
export type ImportTextDto = z.infer<typeof importTextSchema>;
