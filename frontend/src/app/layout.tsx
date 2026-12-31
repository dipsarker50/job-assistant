import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { getTheme } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Job Assistant",
  description: "Find jobs and prepare CVs",
};

export const viewport: Viewport = { viewportFit: "cover" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Pages must be built per request so each gets its own script code (see proxy.ts).
  await connection();
  const theme = await getTheme();
  return (
    <html lang="en" data-theme={theme === "system" ? undefined : theme}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
