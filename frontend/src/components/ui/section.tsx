import type { ReactNode } from "react";

type Props = { title: string; description: string; children: ReactNode };

export function Section({ title, description, children }: Props) {
  return (
    <section className="grid gap-4 border-t border-line py-8 md:grid-cols-[15rem_minmax(0,38rem)] md:gap-12">
      <div>
        <h2 className="heading">{title}</h2>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
