import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  /** Public address of the website, e.g. http://localhost:3000 */
  APP_ORIGIN: z.url().transform((value) => new URL(value).origin),
  /** Connects as portal_auth: login tables only. */
  AUTH_DATABASE_URL: z.string().min(1),
  /** Connects as portal_app: user-owned tables, limited by row-level security. */
  APP_DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  /** 32 random bytes, base64. Encrypts users' API keys. */
  CREDENTIALS_KEY: z
    .string()
    .refine((value) => Buffer.from(value, "base64").length === 32, "must be 32 bytes in base64"),
  /** The isolated LaTeX compiler. */
  LATEX_URL: z.url(),
  /** Automated tests only: sends all AI requests to a fake provider. */
  AI_TEST_URL: z.url().optional(),
  /** Automated tests only: sends all Apify requests to a fake service. */
  APIFY_TEST_URL: z.url().optional(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().default("Job Assistant <no-reply@localhost>"),
});

export type Env = z.infer<typeof envSchema>;

export const ENV = Symbol("ENV");

/** Stops startup with the names of bad settings, never their values. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment settings:\n${problems.join("\n")}`);
  }
  return result.data;
}
