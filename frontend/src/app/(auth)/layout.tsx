import type { ReactNode } from "react";
import { MatchScale } from "@/components/jobs/match-scale";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { getTheme } from "@/lib/theme";

const examples = [
  ["Backend Developer", "Company A", 31],
  ["Support Engineer", "Company B", 44],
  ["Junior Web Developer", "Company C", 52],
  ["React Developer", "Company D", 68],
  ["Software Engineer", "Company E", 71],
  ["Full Stack Developer", "Company F", 86],
].map(([title, company, score]) => ({ id: String(title), title: String(title), company: String(company), score: Number(score) }));

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const theme = await getTheme();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(24rem,2fr)_3fr]">
      <main className="flex flex-col gap-10 bg-surface px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <p className="text-lg font-bold tracking-tight">Job Assistant</p>
          <ThemeSwitch initial={theme} />
        </div>
        <div className="m-auto w-full max-w-sm">{children}</div>
      </main>
      <aside className="grid content-center gap-10 px-5 py-14 sm:px-10 lg:px-16">
        <p className="max-w-[16ch] text-balance text-[clamp(2rem,1.2rem+2.6vw,3.75rem)] leading-[1.05] font-bold tracking-tight">
          See which jobs fit your CV
        </p>
        <figure>
          <MatchScale points={examples} threshold={60} />
          <figcaption className="mt-4 max-w-[52ch] text-muted">
            Example. Each dot is a job, scored from 0 to 100 against your CV. You choose where a good match starts.
          </figcaption>
        </figure>
      </aside>
    </div>
  );
}
