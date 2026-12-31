import { z } from "zod";

export const alertEmailSchema = z.object({
  email: z.string().trim().max(254, "This email address is too long").pipe(z.email("Enter a valid email address")),
});
export type AlertEmailDto = z.infer<typeof alertEmailSchema>;

export const alertCodeSchema = z.object({ code: z.string().min(1).max(100) });
export type AlertCodeDto = z.infer<typeof alertCodeSchema>;
