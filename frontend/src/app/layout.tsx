import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { getTheme } from "@/lib/theme";
import "./globals.css";

const publicSans = localFont({
  src: "./fonts/public-sans.woff2",
  weight: "100 900",
  variable: "--font-public-sans",
});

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
    <html lang="en" className={publicSans.variable} data-theme={theme === "system" ? undefined : theme}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
