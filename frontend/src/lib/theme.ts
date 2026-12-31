import "server-only";
import { cookies } from "next/headers";

export type Theme = "light" | "dark" | "system";

/** Kept in a cookie, so the first paint already has the right colours. */
export async function getTheme(): Promise<Theme> {
  const saved = (await cookies()).get("theme")?.value;
  return saved === "light" || saved === "dark" ? saved : "system";
}
