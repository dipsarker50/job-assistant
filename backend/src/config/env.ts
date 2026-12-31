import { z } from "zod";

/** Docker passes a setting that is not filled in as empty text. */
const optional = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const settings = z.object({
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
  /** Automated tests only: stands in for himalayas.app. */
  HIMALAYAS_TEST_URL: z.url().optional(),
  /** The email account that sends. Empty: emails go to the test mailbox. */
  SMTP_USER: optional,
  SMTP_PASSWORD: optional,
  SMTP_HOST: optional,
  SMTP_PORT: z.preprocess(
    (value) => value || undefined,
    z.coerce.number().int().min(1).max(65535).optional(),
  ),
  MAIL_FROM: optional,
});

/** On the internet, a missing email account or a leftover test setting must stop the start. */
const safeSettings = settings.superRefine((env, context) => {
  if (!env.APP_ORIGIN.startsWith("https://")) return;
  for (const name of ["SMTP_USER", "SMTP_PASSWORD"] as const) {
    if (!env[name]) context.addIssue({ code: "custom", path: [name], message: "is needed on a server" });
  }
  for (const name of ["AI_TEST_URL", "APIFY_TEST_URL", "HIMALAYAS_TEST_URL"] as const) {
    if (env[name]) context.addIssue({ code: "custom", path: [name], message: "is only for tests" });
  }
});

const envSchema = safeSettings.transform((env) => {
  const user = env.SMTP_USER;
  const host = env.SMTP_HOST ?? (user ? "smtp.gmail.com" : "mailpit");
  return {
    ...env,
    SMTP_HOST: host,
    SMTP_PORT: env.SMTP_PORT ?? (user ? 465 : 1025),
    // Google shows app passwords in groups of four letters.
    SMTP_PASSWORD:
      host === "smtp.gmail.com" ? env.SMTP_PASSWORD?.replace(/\s/g, "") : env.SMTP_PASSWORD,
    MAIL_FROM: env.MAIL_FROM ?? `Job Assistant <${user ?? "no-reply@localhost"}>`,
  };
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
