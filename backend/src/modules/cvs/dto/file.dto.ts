import { z } from "zod";

export const fileNameSchema = z.object({
  name: z
    .string("The file needs a name")
    .transform((name) => name.replace(/[\p{Cc}\p{Cf}/\\]/gu, "").trim())
    .pipe(z.string().min(1, "The file needs a name").max(150, "This file name is too long")),
});
export type FileNameDto = z.infer<typeof fileNameSchema>;

/** Which photo in the code, counted from 1. */
export const photoNumberSchema = z.coerce.number().int().min(1).max(50);
