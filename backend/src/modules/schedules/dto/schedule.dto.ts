import { z } from "zod";
import { cvSearchSchema, titleSearchSchema } from "../../searches/dto/search.dto.js";

const daily = {
  time: z.string("Choose a time").regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Choose a time"),
  enabled: z.boolean().default(true),
  email: z.boolean().default(true),
};

export const saveScheduleSchema = z.discriminatedUnion(
  "source",
  [titleSearchSchema.extend(daily), cvSearchSchema.extend(daily)],
  "Choose a website",
);
export type SaveScheduleDto = z.infer<typeof saveScheduleSchema>;

export const switchScheduleSchema = z.object({ enabled: z.boolean() });
export type SwitchScheduleDto = z.infer<typeof switchScheduleSchema>;
