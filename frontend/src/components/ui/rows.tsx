import type { ReactNode } from "react";

/** A list with lines between its rows, for use in a panel. */
export function Rows({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="divide-y-[1.5px] divide-line">
      {children}
    </ul>
  );
}

type Props = { title: ReactNode; note?: ReactNode; big?: boolean; label?: ReactNode; children?: ReactNode };

/** A name with a short note, a label, and its buttons on the right (below it on a phone). */
export function Row({ title, note, big = false, label, children }: Props) {
  return (
    <li className="flex items-center gap-x-5 gap-y-3 py-5 first:pt-0 last:pb-0 max-wide:flex-wrap">
      <div className="min-w-0 flex-1 ">
        <h3 className={`break-words ${big ? "heading" : "text-name font-[690]"}`}>{title}</h3>
        {note && <div className="break-words text-muted">{note}</div>}
      </div>
      {label}
      <div className="flex items-center gap-x-3 empty:hidden max-wide:w-full max-wide:*:flex-1 wide:shrink-0">{children}</div>
    </li>
  );
}
