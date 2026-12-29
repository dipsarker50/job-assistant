import { z } from "zod";
import { isPrintable } from "../../cvs/latex/wording.js";

const cvId = z.uuid("Unknown CV").optional();

export const createCvDocumentSchema = z.object({
  cvId,
  mode: z.enum(["manual", "auto"], "Choose who picks the parts").optional(),
  /** Parts that may change for this job. Left out: the parts ticked in the CV. */
  blockIds: z.array(z.string().max(200)).min(1, "Choose at least one part").max(200).optional(),
});
export type CreateCvDocumentDto = z.infer<typeof createCvDocumentSchema>;

const printable = "Use Latin letters only. The PDF font cannot show some of these characters";
export const createLetterSchema = z.object({
  cvId,
  name: z.string("Enter your name").trim().min(1, "Enter your name").max(100).refine(isPrintable, printable),
});
export type CreateLetterDto = z.infer<typeof createLetterSchema>;

export const approveCvSchema = z.object({
  /** Ids of the changed parts to use. The others keep the original text. */
  accept: z.array(z.string().max(200)).max(200),
});
export type ApproveCvDto = z.infer<typeof approveCvSchema>;

export const approveLetterSchema = z.object({
  text: z
    .string("Write the letter")
    .max(10_000, "This letter is too long")
    .transform((text) => text.replace(/\r\n?/g, "\n").replace(/\t/g, " ").trim())
    .refine((text) => text.length > 0, "Write the letter")
    .refine(isPrintable, printable),
});
export type ApproveLetterDto = z.infer<typeof approveLetterSchema>;

export const uploadSchema = z.object({
  name: z
    .string("The file needs a name")
    .transform((name) => name.replace(/[\p{Cc}\p{Cf}/\\]/gu, "").trim())
    .pipe(z.string().min(1, "The file needs a name").max(150, "This file name is too long")),
});
export type UploadDto = z.infer<typeof uploadSchema>;
