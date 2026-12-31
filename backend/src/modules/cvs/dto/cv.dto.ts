import { z } from "zod";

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

export const findPhotosSchema = z.object({ source });
export type FindPhotosDto = z.infer<typeof findPhotosSchema>;

export const importTextSchema = z.object({
  name,
  text: z.string("Paste your CV").max(60_000, "This text is too long"),
});
export type ImportTextDto = z.infer<typeof importTextSchema>;
