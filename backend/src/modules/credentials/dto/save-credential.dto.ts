import { z } from "zod";

/**
 * A fixed list. Users never supply a web address, so the server cannot be
 * tricked into calling internal services.
 */
export const PROVIDERS = ["apify", "openrouter", "openai", "deepinfra"] as const;

export const providerSchema = z.enum(PROVIDERS, "Unknown provider");
export type Provider = z.infer<typeof providerSchema>;

export const saveCredentialSchema = z.object({
  secret: z
    .string("Enter a key")
    .trim()
    .min(16, "This key looks too short")
    .max(512, "This key looks too long")
    .regex(/^[\x21-\x7e]+$/, "A key cannot contain spaces or special characters"),
});
export type SaveCredentialDto = z.infer<typeof saveCredentialSchema>;
