import { z } from "zod";

export const fileNameSchema = z.object({
  name: z
    .string("The file needs a name")
    .transform((name) => name.replace(/[\p{Cc}\p{Cf}/\\]/gu, "").trim())
    .pipe(z.string().min(1, "The file needs a name").max(150, "This file name is too long")),
});
export type FileNameDto = z.infer<typeof fileNameSchema>;

/** The PDF maker accepts the same names. */
export const pictureNameSchema = z
  .string()
  .regex(/^[A-Za-z0-9_][A-Za-z0-9_ .-]{0,99}\.(?:png|jpe?g)$/i, "Use a PNG or JPG picture with a simple name");
