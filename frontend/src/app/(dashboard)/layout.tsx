import type { ReactNode } from "react";
import { Header } from "@/components/layout/header";
import { requireUser } from "@/lib/server-api";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <Header user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </>
  );
}
