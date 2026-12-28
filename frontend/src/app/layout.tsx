import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Job Assistant",
  description: "Find jobs and prepare CVs",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Pages must be built per request so each gets its own script code (see proxy.ts).
  await connection();
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
