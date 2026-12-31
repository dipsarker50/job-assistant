import type { ReactNode } from "react";

type Props = { title: string; lang?: string; note?: ReactNode; children?: ReactNode };

/** The title of a page, with its main buttons on the right (below it on a phone). */
export function PageHead({ title, lang, note, children }: Props) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4 wide:mb-6 wide:gap-5">
      <div className="min-w-0">
        <h1 lang={lang} className="title break-words">
          {title}
        </h1>
        {note && <p className="mt-2 text-muted">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3 max-wide:w-full max-wide:*:flex-1">{children}</div>}
    </div>
  );
}
