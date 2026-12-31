import { z } from "zod";
import { aiProviderSchema } from "../../credentials/dto/save-credential.dto.js";

function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const modelSchema = z.string().regex(/^[\w.:\/@~-]{1,200}$/, "Unknown AI model");

/** Settings that are left out stay as they are. */
export const updateSettingsSchema = z
  .object({
    timezone: z.string().max(64).refine(isTimezone, "Unknown timezone"),
    qualifyThreshold: z
      .int("Score must be a whole number")
      .min(0, "Score must be 0 or more")
      .max(100, "Score must be 100 or less"),
    aiProvider: aiProviderSchema,
    aiModel: modelSchema,
    /** Null turns the backup off. */
    backupProvider: aiProviderSchema.nullable(),
    backupModel: modelSchema.nullable(),
  })
  .partial();
export type UpdateSettingsDto = z.infer<typeof updateSettingsSchema>;
