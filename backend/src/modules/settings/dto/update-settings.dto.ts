import { z } from "zod";

function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const updateSettingsSchema = z.object({
  timezone: z.string().max(64).refine(isTimezone, "Unknown timezone"),
  qualifyThreshold: z
    .int("Score must be a whole number")
    .min(0, "Score must be 0 or more")
    .max(100, "Score must be 100 or less"),
});
export type UpdateSettingsDto = z.infer<typeof updateSettingsSchema>;
