import type { ReactNode } from "react";

type Props = { title: string; description?: string; id?: string; children: ReactNode };

/** A white panel with a heading. */
export function Section({ title, description, id, children }: Props) {
  return (
    <section id={id} className="panel min-w-0 scroll-mt-4 px-5 py-6 wide:px-8">
      <h2 className="heading">{title}</h2>
      {description && <p className="mt-2 text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
