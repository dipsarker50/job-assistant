import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ plugins: [twoFactorClient()] });

type AuthResult<T> = {
  data: T | null;
  error: { message?: string; status: number; code?: string } | null;
};

/** Turns a login library reply into data or a readable error. */
export function unwrap<T>({ data, error }: AuthResult<T>): T {
  if (error?.status === 429) throw new Error("Too many attempts. Please wait a few minutes.");
  if (error) throw new Error(error.message || "Something went wrong. Please try again.");
  return data as T;
}
