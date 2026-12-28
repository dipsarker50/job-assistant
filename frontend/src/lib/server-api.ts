import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { User } from "@/types";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

/** Reads from the backend as the current visitor, while a page is being built. */
export async function fetchFromBackend<T>(path: string): Promise<T> {
  const visitor = (await headers()).get("x-forwarded-for");
  const response = await fetch(`${BACKEND_URL}/api${path}`, {
    cache: "no-store",
    headers: {
      cookie: (await cookies()).toString(),
      ...(visitor ? { "x-forwarded-for": visitor } : {}),
    },
  });
  if (response.status === 401) redirect("/login");
  if (response.status === 404 || response.status === 400) notFound();
  if (!response.ok) throw new Error(`Backend returned ${response.status} for ${path}`);
  return response.json() as Promise<T>;
}

export async function getUser(): Promise<User | null> {
  const session = await fetchFromBackend<{ user: User } | null>("/auth/get-session");
  return session?.user ?? null;
}

export async function requireUser(): Promise<User> {
  return (await getUser()) ?? redirect("/login");
}
